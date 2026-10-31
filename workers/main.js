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
// Pairing hangs on a store that already booted its own vault, so a paired vault gets
// a fresh directory. This core records the active one, last block wins
const PAIR_TIMEOUT = 120000
const HOST_VAULT = 'autopass'
const vaultPointer = store.get({ name: 'autopass-vault' })
let passStore = null
let pass = null
let activePairer = null

const hex = (buffer) => b4a.toString(buffer, 'hex')

function sendSession() {
  if (activePairer) send({ type: 'session', status: 'pairing' })
  else if (!pass) send({ type: 'session', status: 'none' })
  else {
    send({
      type: 'session',
      status: 'open',
      key: hex(pass.key),
      writerKey: hex(pass.writerKey),
      writable: pass.writable
    })
  }
}

let pushChain = Promise.resolve()
let pushPending = false

// One push at a time so entries can't arrive out of order. A burst of updates
// collapses into a single push, since each one reads the full list anyway
function pushEntries() {
  if (pushPending) return
  pushPending = true
  pushChain = pushChain.then(async () => {
    pushPending = false
    try {
      sendSession()
      const records = await pass.list().toArray()
      const entries = records.map(({ key, value, file }) => ({
        key,
        value,
        hasFile: !!file
      }))
      send({ type: 'entries', entries })
    } catch (err) {
      sendError('entries', err)
    }
  })
}

function requirePass() {
  if (!pass) throw new Error('No vault open')
  return pass
}

async function openVault(dirname) {
  const openedStore = new Corestore(path.join(pear.storage, dirname))
  const opened = new Autopass(openedStore)
  try {
    await opened.ready()
  } catch (err) {
    await opened.close().catch(() => {})
    await openedStore.close().catch(() => {})
    throw err
  }
  passStore = openedStore
  pass = opened
  pass.on('update', pushEntries)
  pushEntries()
}

// A device has no vault until it hosts or pairs, because pairing can't join one
// that already booted. Later launches reopen whichever vault the pointer names
async function boot() {
  await vaultPointer.ready()
  if (vaultPointer.length === 0) return sendSession()
  await openVault(b4a.toString(await vaultPointer.get(vaultPointer.length - 1)))
}

const vaultReady = boot()
vaultReady.catch((err) => {
  sendError('boot', err)
  sendSession()
})

async function host() {
  if (activePairer) throw new Error('Pairing in progress')
  if (pass) return sendSession()
  await openVault(HOST_VAULT)
  await vaultPointer.append(b4a.from(HOST_VAULT))
}

async function pair(invite) {
  if (activePairer) throw new Error('Pairing already in progress')

  const dirname = `autopass-${Date.now()}`
  const pairedStore = new Corestore(path.join(pear.storage, dirname))
  const pairer = Autopass.pair(pairedStore, invite)
  activePairer = pairer
  sendSession()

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
    await vaultPointer.append(b4a.from(dirname))
  } catch (err) {
    await (paired ?? pairer.pass)?.close().catch(() => {})
    await pairer.close().catch(() => {})
    await pairedStore.close().catch(() => {})
    throw timedOut ? new Error('Pairing timed out') : err
  } finally {
    clearTimeout(timeout)
    activePairer = null
    sendSession()
  }

  const previous = pass
  const previousStore = passStore
  previous?.off('update', pushEntries)
  pass = paired
  passStore = pairedStore
  pass.on('update', pushEntries)
  pushEntries()

  // The new vault is already live, so a failure here must not read as a failed pair
  try {
    await previous?.close()
    await previousStore?.close()
  } catch (err) {
    sendError('closeVault', err)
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
  await pass?.close()
  await passStore?.close()
  await swarm.destroy()
  await pear.close()
  await store.close()
})

async function handle(message) {
  switch (message.type) {
    case 'host':
      await host()
      break
    case 'add': {
      const file = message.file ? b4a.from(message.file, 'base64') : undefined
      await requirePass().add(message.key, message.value, file)
      break
    }
    case 'remove':
      await requirePass().remove(message.key)
      break
    case 'getFile': {
      const vault = requirePass()
      await vault.base.update()
      const record = await vault.get(message.key)
      const file = record?.file ? b4a.toString(record.file, 'base64') : null
      send({ type: 'file', key: message.key, data: file })
      break
    }
    case 'createInvite': {
      const readOnly = !!message.readOnly
      send({ type: 'invite', invite: await requirePass().createInvite({ readOnly }), readOnly })
      break
    }
    case 'pair':
      await pair(message.invite)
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

  // Requests run in arrival order so a read sees earlier writes. Pairing can take
  // minutes and would block everything behind it, so it only waits for earlier requests and nothing queues behind it
  if (message.type === 'pair') requestChain.then(run)
  else requestChain = requestChain.then(run)
})
