const PearRuntime = require('pear-mobile') // pear-runtime on desktop; pear-mobile on mobile
const Hyperswarm = require('hyperswarm')
const Corestore = require('corestore')
const goodbye = require('graceful-goodbye')
const FramedStream = require('framed-stream')
const path = require('bare-path')
const dir = require('bare-storage')
const { isBareKit } = require('which-runtime')
const Autopass = require('autopass')
const b4a = require('b4a')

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
const sendError = (action, err) => {
  console.error(`[worker] ${action} failed:`, err)
  send({ type: 'error', action, message: err?.message ?? String(err) })
}

// Autopass setup
// A pairing invite grants access to a whole vault, so each game gets its own vault and only
// its players can read it. This core lists the vault directories, one block per game
const PAIR_TIMEOUT = 120000
const GAME_KEY = 'game'
const PLAYER_PREFIX = 'player:'
const HAND_PREFIX = 'hand:'
const vaultDirs = store.get({ name: 'game-vaults' })
const games = new Map() // game id (the vault key in hex) -> { pass, store }
let activePairer = null

const hex = (buffer) => b4a.toString(buffer, 'hex')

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
      for (const [id, { pass }] of games) {
        const records = await pass.list().toArray()
        const entries = records.map(({ key, value, file }) => ({
          key,
          value,
          hasFile: !!file
        }))
        list.push({ id, writerKey: hex(pass.writerKey), writable: pass.writable, entries })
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

function addGame(pass, passStore) {
  const id = hex(pass.key)
  games.set(id, { pass, store: passStore })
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

async function openVault(dirname) {
  const openedStore = new Corestore(path.join(pear.storage, dirname))
  const opened = new Autopass(openedStore)
  try {
    await opened.ready()
  } catch (err) {
    await closeVault(opened, openedStore)
    throw err
  }
  return addGame(opened, openedStore)
}

// One broken vault must not take the other games down with it
async function boot() {
  await vaultDirs.ready()
  const dirnames = new Set()
  for (let i = 0; i < vaultDirs.length; i++) {
    dirnames.add(b4a.toString(await vaultDirs.get(i)))
  }
  for (const dirname of dirnames) {
    await openVault(dirname).catch((err) => sendError('openGame', err))
  }
  pushGames()
}

const vaultReady = boot()
vaultReady.catch((err) => sendError('boot', err))

async function createGame({ ref, name, playerName, cards }) {
  const dirname = `game-${Date.now()}`
  const id = await openVault(dirname)
  const { pass, store: passStore } = games.get(id)
  try {
    await pass.add(
      GAME_KEY,
      JSON.stringify({ name, host: playerName, hostWriterKey: hex(pass.writerKey) })
    )
    if (cards?.length) {
      await pass.add(`${HAND_PREFIX}${hex(pass.writerKey)}`, JSON.stringify({ cards }))
    }
    await vaultDirs.append(b4a.from(dirname))
    send({ type: 'gameCreated', ref, id, invite: await pass.createInvite({ readOnly: false }) })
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
  const pairer = Autopass.pair(pairedStore, invite)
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

  addGame(paired, pairedStore)

  // The game is already live, so a failure here must not read as a failed join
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
    case 'add': {
      const file = message.file ? b4a.from(message.file, 'base64') : undefined
      await requireGame(message.gameId).add(message.key, message.value, file)
      break
    }
    case 'remove':
      await requireGame(message.gameId).remove(message.key)
      break
    case 'getFile': {
      const vault = requireGame(message.gameId)
      await vault.base.update()
      const record = await vault.get(message.key)
      const file = record?.file ? b4a.toString(record.file, 'base64') : null
      send({ type: 'file', gameId: message.gameId, key: message.key, data: file })
      break
    }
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

  const run = () => handle(message).catch((err) => sendError(message.type, err))

  // Requests run in arrival order so a read sees earlier writes. Joining can take
  // minutes and would block everything behind it, so it only waits for earlier requests and nothing queues behind it
  if (message.type === 'join') requestChain.then(run)
  else requestChain = requestChain.then(run)
})
