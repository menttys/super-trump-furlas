const PearRuntime = require('pear-mobile') // pear-runtime on desktop; pear-mobile on mobile
// lib that allows peer-to-peer networking using finding peers in the network
const Hyperswarm = require('hyperswarm')
const Corestore = require('corestore')
const goodbye = require('graceful-goodbye')
const FramedStream = require('framed-stream')
const path = require('bare-path')
const dir = require('bare-storage')
const { isBareKit } = require('which-runtime')
const Autopass = require('autopass')
const b4a = require('b4a')
const fs = require('bare-fs')
const { deriveCode } = require('./verifyCode')

// mobile doesn't have the executable path (argv[0])
// and the worker entry path (argv[1]) in the workers argv‘s
// ... to reuse the same worker in all platforms this logic is needed
const argv = (index) => Bare.argv[index + (isBareKit ? 0 : 2)]

const updaterConfig = {
  updates: argv(0) !== 'false',
  version: argv(1),
  upgrade: argv(2),
  name: argv(3),
  dir: argv(4) || dir.persistent(), // argv[4] is undefined in mobile
  app: argv(5) // argv[5] is undefined in mobile
}

//debug information for worker startup
console.log('[worker] started, updates:', updaterConfig.updates)
console.log('[worker] argv:', Bare.argv)

const pipe = new FramedStream(Bare.IPC)
const store = new Corestore(path.join(updaterConfig.dir, 'pear-mobile', 'corestore'))
const swarm = new Hyperswarm()
const pear = new PearRuntime({ ...updaterConfig, swarm, store })

const send = (message) => pipe.write(JSON.stringify(message))
const sendError = (action, err, ref) => {
  console.error(`[worker] ${action} failed:`, err)
  send({ type: 'error', action, ref, message: err?.message ?? String(err) })
}
// Only a request that carries a ref is waiting for an answer
const sendDone = ({ type, ref }) => {
  if (ref) send({ type: 'done', ref, action: type })
}

// Autopass setup
// A pairing invite grants access to a whole vault, so each game gets its own vault and only
// its players can read it. This core lists the vault directories, one block per game
const PAIR_TIMEOUT = 120000
const GAME_KEY = 'game'
const PLAYER_PREFIX = 'player:'
const HAND_PREFIX = 'hand:'
const CONFIRM_PREFIX = 'confirm:'
const vaultDirs = store.get({ name: 'game-vaults' })
const games = new Map() // game id (the vault key in hex) -> { pass, store, dirname }
let activePairer = null

const hex = (buffer) => b4a.toString(buffer, 'hex')
const isHost = (pass) => b4a.equals(pass.key, pass.writerKey)

// Tells the other side a code check is done, so both can move on together. Autopass records carry
// no author, so this only paces the flow: trust stays in each device's local `confirmed` flag
const confirmKey = (side, writerKey) => `${CONFIRM_PREFIX}${side}:${writerKey}`

// Device-local flags that must never replicate into the vault: which players this device
// confirmed, which games it considers compromised and which vault directories it left
const localStatePath = () => path.join(pear.storage, 'local-state.json')

function readLocalState() {
  try {
    const state = JSON.parse(b4a.toString(fs.readFileSync(localStatePath())))
    console.log('[worker] read local state:', state)
    return { confirmed: {}, compromised: {}, left: [], ...state }
  } catch {
    return { confirmed: {}, compromised: {}, left: [] }
  }
}

function updateLocalState(change) {
  const state = readLocalState()
  console.log('[worker] updating local state with change:', change)
  change(state)
  fs.mkdirSync(pear.storage, { recursive: true })
  fs.writeFileSync(localStatePath(), JSON.stringify(state))
}

let pushChain = Promise.resolve()
let pushPending = false

// One push at a time so games can't arrive out of order. A burst of updates
// collapses into a single push, since each one reads every full list anyway
function pushGames() {
  if (pushPending) return
  pushPending = true
  pushChain = pushChain.then(async () => {
    pushPending = false
    try {
      const list = []
      const local = readLocalState()
      for (const [id, { pass }] of games) {
        const records = await pass.list().toArray()
        const entries = records.map(({ key, value, file }) => ({
          key,
          value,
          hasFile: !!file
        }))
        // The writers list is written by the host from the authenticated pairing handshake. The
        // key inside a `player:<key>` record is self-asserted, so it is never used for the code
        const writers = await pass.listWriters().toArray()
        const players = writers
          .filter(({ key }) => !b4a.equals(key, pass.key))
          .map(({ key, name, readOnly }) => ({
            writerKey: hex(key),
            name: name || 'Friend',
            role: readOnly ? 'viewer' : 'player',
            code: deriveCode(pass.key, key),
            confirmed: !!local.confirmed[id]?.[hex(key)],
            // A viewer cannot write its answer to the vault, so the host doesn't wait for one
            peerConfirmed:
              (isHost(pass) && readOnly) ||
              entries.some(
                (entry) => entry.key === confirmKey(isHost(pass) ? 'guest' : 'host', hex(key))
              )
          }))
        list.push({
          id,
          writerKey: hex(pass.writerKey),
          hostKey: hex(pass.key),
          writable: pass.writable,
          compromised: !!local.compromised[id],
          players,
          entries
        })
      }
      send({ type: 'games', games: list })
    } catch (err) {
      sendError('games', err)
    }
  })
}

function requireGame(id) {
  const game = games.get(id)
  if (!game) throw new Error('Unknown game')
  return game.pass
}

function addGame(pass, passStore, dirname) {
  const id = hex(pass.key)
  games.set(id, { pass, store: passStore, dirname })
  pass.on('update', pushGames)
  pushGames()
  return id
}

function removeGame(id) {
  const game = games.get(id)
  game?.pass.off('update', pushGames)
  games.delete(id)
  pushGames()
}

async function closeVault(pass, passStore) {
  await pass?.close().catch(() => {})
  await passStore.close().catch(() => {})
}

async function confirmPlayer(gameId, writerKey) {
  const pass = requireGame(gameId)
  // Written first: if this throws the code still shows as unchecked and can be confirmed again
  if (pass.writable) {
    await pass.add(confirmKey(isHost(pass) ? 'host' : 'guest', writerKey), JSON.stringify({}))
  }
  updateLocalState((state) => {
    state.confirmed[gameId] = { ...state.confirmed[gameId], [writerKey]: true }
  })
  pushGames()
}

// "They don't": only the host can act on a writable player. Autopass can remove that writer,
// but a viewer was never added to the base and removing one would fail inside apply, so a
// viewer, or a host the guest distrusts, can only be answered by leaving the game
async function rejectPlayer(gameId, writerKey) {
  const pass = requireGame(gameId)
  const writer = isHost(pass) ? await pass.getWriter(b4a.from(writerKey, 'hex')) : null
  if (writer && !writer.readOnly) {
    await pass.removeWriter(writer.key)
    return
  }
  updateLocalState((state) => {
    state.compromised[gameId] = true
  })
  pushGames()
}

async function leaveGame(gameId) {
  const game = games.get(gameId)
  if (!game) throw new Error('Unknown game')
  // Recorded first: if this throws the game is still open, so a failed leave really changed nothing
  updateLocalState((state) => {
    state.left.push(game.dirname)
    delete state.confirmed[gameId]
    delete state.compromised[gameId]
  })
  removeGame(gameId)
  await closeVault(game.pass, game.store)
  // Boot skips a left directory, so files that could not be deleted don't undo the leave
  try {
    fs.rmSync(path.join(pear.storage, game.dirname), { recursive: true, force: true })
  } catch (err) {
    console.error('[worker] could not delete vault files:', err)
  }
}

async function openVault(dirname) {
  const openedStore = new Corestore(path.join(pear.storage, dirname))
  const opened = new Autopass(openedStore)
  try {
    await opened.ready()
  } catch (err) {
    await closeVault(opened, openedStore)
    throw err
  }
  return addGame(opened, openedStore, dirname)
}

// One broken vault must not take the other games down with it
async function boot() {
  await vaultDirs.ready()
  const dirnames = new Set()
  for (let i = 0; i < vaultDirs.length; i++) {
    dirnames.add(b4a.toString(await vaultDirs.get(i)))
  }
  const { left } = readLocalState()
  for (const dirname of dirnames) {
    if (left.includes(dirname)) continue
    await openVault(dirname).catch((err) => sendError('openGame', err))
  }
  pushGames()
}

const vaultReady = boot()
vaultReady.catch((err) => sendError('boot', err))

// A viewer's invite is read-only: Autopass adds the joiner to the writers list without
// making them a writer of the base. Asking for the other role replaces the open invite
const createInvite = (pass, role) => pass.createInvite({ readOnly: role === 'viewer' })

// Saved decks are device-local: a JSON file per deck and one JPEG per card photo, so they
// outlive the game they came from and never replicate
const CARD_PREFIX = 'card:'
const templatesDir = () => path.join(pear.storage, 'templates')
const templateFile = (id) => path.join(templatesDir(), `${id}.json`)
const templatePhoto = (id, cardId) => path.join(templatesDir(), `${id}-${cardId}.jpg`)

function readTemplate(id) {
  try {
    return JSON.parse(b4a.toString(fs.readFileSync(templateFile(id))))
  } catch {
    return null
  }
}

function listTemplates() {
  let names = []
  try {
    names = fs.readdirSync(templatesDir())
  } catch {
    return []
  }
  return names
    .filter((file) => file.endsWith('.json'))
    .map((file) => readTemplate(file.slice(0, -5)))
    .filter(Boolean)
    .map(({ id, name, stats, cards, savedAt, plays, playedAt }) => ({
      id,
      name,
      stats,
      savedAt,
      plays: plays ?? 0,
      playedAt: playedAt ?? savedAt,
      count: cards.length,
      cards: cards.map(({ id: cardId, name: cardName }) => ({ id: cardId, name: cardName }))
    }))
    .sort((a, b) => b.savedAt - a.savedAt)
}

const pushTemplates = () => send({ type: 'templates', templates: listTemplates() })

async function saveTemplate(gameId) {
  const pass = requireGame(gameId)
  const records = await pass.list().toArray()
  const meta = JSON.parse(records.find(({ key }) => key === GAME_KEY)?.value ?? '{}')
  const id = String(Date.now())
  const cards = []
  const photos = []
  for (const { key, value } of records) {
    if (!key.startsWith(CARD_PREFIX)) continue
    const { author, ...card } = JSON.parse(value)
    const record = await pass.get(key)
    cards.push(card)
    if (record?.file) photos.push([card.id, record.file])
  }
  if (!cards.length) throw new Error('This game has no cards to save')
  fs.mkdirSync(templatesDir(), { recursive: true })
  for (const [cardId, file] of photos) fs.writeFileSync(templatePhoto(id, cardId), file)
  fs.writeFileSync(
    templateFile(id),
    JSON.stringify({
      id,
      name: meta.name ?? 'Saved deck',
      stats: meta.stats,
      cards: cards.map((card) => ({ ...card, hasPhoto: photos.some(([p]) => p === card.id) })),
      savedAt: Date.now()
    })
  )
  pushTemplates()
}

// The deck picker sorts by these, so starting a game from a deck bumps them
function recordPlay(template) {
  try {
    fs.writeFileSync(
      templateFile(template.id),
      JSON.stringify({ ...template, plays: (template.plays ?? 0) + 1, playedAt: Date.now() })
    )
    pushTemplates()
  } catch {
    // The game already started; a missed count only changes the sort order
  }
}

function deleteTemplate(id) {
  const template = readTemplate(id)
  if (!template) throw new Error('Unknown saved deck')
  for (const card of template.cards) {
    fs.rmSync(templatePhoto(id, card.id), { force: true })
  }
  fs.rmSync(templateFile(id), { force: true })
  pushTemplates()
}

async function createGame(message) {
  const { ref, name, playerName, cards, deck, sourceGameId, stats, role, templateId } = message
  const template = templateId ? readTemplate(templateId) : null
  if (templateId && !template) throw new Error('Unknown saved deck')
  const dirname = `game-${Date.now()}`
  const id = await openVault(dirname)
  const { pass, store: passStore } = games.get(id)
  try {
    const gameStats = template ? template.stats : stats
    await pass.add(
      GAME_KEY,
      JSON.stringify({
        name,
        host: playerName,
        hostWriterKey: hex(pass.writerKey),
        createdAt: Date.now(),
        // Locked once the game starts: the host's stat definitions, Overall is implicit
        ...(Array.isArray(gameStats) && gameStats.length ? { stats: gameStats } : {}),
        // A saved deck arrives complete, so the guest never creates cards
        ...(template ? { deckLocked: true } : {})
      })
    )
    // A rematch carries over the host's own cards, now authored by this vault's writer. Their
    // photos live on the old vault's records, so they are copied over from there
    const source = sourceGameId ? games.get(sourceGameId)?.pass : null
    for (const { hasPhoto, ...card } of Array.isArray(deck) ? deck : []) {
      const file = hasPhoto ? (await source?.get(`${CARD_PREFIX}${card.id}`))?.file : undefined
      await pass.add(
        `${CARD_PREFIX}${card.id}`,
        JSON.stringify({ ...card, author: hex(pass.writerKey) }),
        file ?? undefined
      )
    }
    for (const { hasPhoto, ...card } of template?.cards ?? []) {
      let file
      if (hasPhoto) {
        try {
          file = fs.readFileSync(templatePhoto(template.id, card.id))
        } catch {
          file = undefined
        }
      }
      await pass.add(
        `${CARD_PREFIX}${card.id}`,
        JSON.stringify({ ...card, author: hex(pass.writerKey) }),
        file
      )
    }
    if (cards?.length) {
      await pass.add(`${HAND_PREFIX}${hex(pass.writerKey)}`, JSON.stringify({ cards }))
    }
    await vaultDirs.append(b4a.from(dirname))
    send({ type: 'gameCreated', ref, id, invite: await createInvite(pass, role) })
    if (template) recordPlay(template)
  } catch (err) {
    removeGame(id)
    await closeVault(pass, passStore)
    throw err
  }
}

async function join(invite, playerName) {
  if (activePairer) throw new Error('Already joining a game')

  const dirname = `game-${Date.now()}`
  const pairedStore = new Corestore(path.join(pear.storage, dirname))
  const pairer = Autopass.pair(pairedStore, invite, { name: playerName || 'Friend' })
  activePairer = pairer
  send({ type: 'joining', active: true })

  let timedOut = false
  let paired = null
  const timeout = setTimeout(() => {
    timedOut = true
    pairer.close().catch(() => {})
  }, PAIR_TIMEOUT)

  try {
    // finished() never rejects for a bad invite, that failure only surfaces on ready()
    paired = await Promise.race([
      pairer.finished(),
      pairer.ready().then(() => new Promise(() => {}))
    ])
    await paired.ready()
    if (games.has(hex(paired.key))) throw new Error('You are already in this game')
    await vaultDirs.append(b4a.from(dirname))
  } catch (err) {
    await (paired ?? pairer.pass)?.close().catch(() => {})
    await pairer.close().catch(() => {})
    await pairedStore.close().catch(() => {})
    throw timedOut ? new Error('Joining timed out') : err
  } finally {
    clearTimeout(timeout)
    activePairer = null
    send({ type: 'joining', active: false })
  }

  addGame(paired, pairedStore, dirname)

  // The game is already live, so a failure here must not read as a failed join. A viewer
  // cannot write, its name reaches the others through the writers list instead
  if (!paired.writable) return
  try {
    await paired.add(
      `${PLAYER_PREFIX}${hex(paired.writerKey)}`,
      JSON.stringify({ name: playerName || 'Friend' })
    )
  } catch (err) {
    sendError('addPlayer', err)
  }
}

pear.updater.on('error', (err) => sendError('updater', err))
if (updaterConfig.updates !== false) {
  swarm.on('connection', (connection) => store.replicate(connection))
  swarm.join(pear.updater.drive.core.discoveryKey, {
    client: true,
    server: false
  })
}

console.log('Application storage:', pear.storage)

pear.updater.on('updating', () => send({ type: 'update', status: 'updating' }))
pear.updater.on('updated', () => send({ type: 'update', status: 'updated' }))
pear.on('minver-required', () => send({ type: 'update', status: 'incompatible' })) // for mobile store update notification

goodbye(async () => {
  await vaultReady.catch(() => {})
  await activePairer?.close().catch(() => {})
  for (const { pass, store: passStore } of games.values()) {
    await pass.close()
    await passStore.close()
  }
  await swarm.destroy()
  await pear.close()
  await store.close()
})

async function handle(message) {
  switch (message.type) {
    case 'createGame':
      await createGame(message)
      break
    case 'createInvite': {
      const invite = await createInvite(requireGame(message.gameId), message.role)
      send({ type: 'invite', ref: message.ref, gameId: message.gameId, invite })
      break
    }
    case 'confirmPlayer':
      await confirmPlayer(message.gameId, message.writerKey)
      break
    case 'rejectPlayer':
      await rejectPlayer(message.gameId, message.writerKey)
      break
    case 'leaveGame':
      await leaveGame(message.gameId)
      sendDone(message)
      break
    case 'add': {
      const file = message.file ? b4a.from(message.file, 'base64') : undefined
      await requireGame(message.gameId).add(message.key, message.value, file)
      sendDone(message)
      break
    }
    case 'remove':
      await requireGame(message.gameId).remove(message.key)
      sendDone(message)
      break
    case 'getFile': {
      const vault = requireGame(message.gameId)
      await vault.base.update()
      const record = await vault.get(message.key)
      const file = record?.file ? b4a.toString(record.file, 'base64') : null
      send({ type: 'file', gameId: message.gameId, key: message.key, data: file })
      break
    }
    case 'listTemplates':
      pushTemplates()
      break
    // The app connected (or reconnected after Fast Refresh): every vault has opened by now, since
    // requests wait for boot, so send the full lists and then say the data is complete
    case 'sync':
      pushGames()
      await pushChain
      pushTemplates()
      send({ type: 'ready' })
      break
    case 'saveTemplate':
      await saveTemplate(message.gameId)
      sendDone(message)
      break
    case 'deleteTemplate':
      deleteTemplate(message.templateId)
      sendDone(message)
      break
    case 'join':
      await join(message.invite, message.playerName)
      break
    case 'applyUpdate':
      try {
        await pear.ready()
        await pear.updater.applyUpdate()
        send({ type: 'update', status: 'applied' })
      } catch (err) {
        send({ type: 'update', status: 'failed', message: err?.message ?? String(err) })
      }
      break
    default:
      throw new Error(`Unknown message type: ${message.type}`)
  }
}

let requestChain = vaultReady.catch(() => {})

pipe.on('data', (data) => {
  let message = null
  try {
    message = JSON.parse(data.toString())
  } catch (err) {
    sendError('parse', err)
    return
  }

  const run = () => handle(message).catch((err) => sendError(message.type, err, message.ref))

  // Requests run in arrival order so a read sees earlier writes. Joining can take
  // minutes and would block everything behind it, so it only waits for earlier requests and nothing queues behind it
  if (message.type === 'join') requestChain.then(run)
  else requestChain = requestChain.then(run)
})
