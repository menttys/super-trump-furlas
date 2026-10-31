/* global __DEV__ */

import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { create } from 'zustand'
import { reloadAppAsync } from 'expo-modules-core'
import PearRuntime from 'pear-mobile'
import FramedStream from 'framed-stream'
import b4a from 'b4a'

import bundle from '../worker.bundle.js'
import { version, upgrade, name, productName } from '../../package.json'

export type HandCard = { id: string; name: string; points: number }

export type Entry = { key: string; value: string; hasFile: boolean }

export type InviteRole = 'player' | 'viewer'

export type WorkerPlayer = {
  writerKey: string
  name: string
  role: InviteRole
  code: string
  confirmed: boolean
}

export type WorkerGame = {
  id: string
  writerKey: string
  hostKey: string
  writable: boolean
  compromised: boolean
  players: WorkerPlayer[]
  entries: Entry[]
}

export type UpdateStatus =
  'idle' | 'updating' | 'updated' | 'applying' | 'applied' | 'incompatible' | 'failed'

export type WorkerRequest =
  | {
      type: 'createGame'
      ref: string
      name: string
      playerName: string
      cards?: HandCard[]
      role?: InviteRole
    }
  | { type: 'createInvite'; ref: string; gameId: string; role: InviteRole }
  | { type: 'confirmPlayer'; gameId: string; writerKey: string }
  | { type: 'rejectPlayer'; gameId: string; writerKey: string }
  | { type: 'leaveGame'; gameId: string }
  | { type: 'join'; invite: string; playerName: string }
  | { type: 'add'; gameId: string; key: string; value: string; file?: string }
  | { type: 'remove'; gameId: string; key: string }
  | { type: 'getFile'; gameId: string; key: string }
  | { type: 'applyUpdate' }

// The worklet owns the Corestore directories and holds their file locks, and it cannot be
// stopped through pear-mobile. Starting a second one fails with "File descriptor could not be
// locked", and Fast Refresh re-runs this module when it or an import changes (package.json, the
// worker bundle), so the pipe lives on globalThis to outlast those re-runs
const shared = globalThis as typeof globalThis & {
  __workerPipe?: { pipe: FramedStream; bundle: unknown }
}

function getPipe() {
  if (shared.__workerPipe) {
    if (__DEV__ && shared.__workerPipe.bundle !== bundle) {
      console.warn('Worker bundle changed, relaunch the app to run it')
    }
    return shared.__workerPipe.pipe
  }
  const IPC = PearRuntime.run('/worker.bundle', bundle, [
    (!__DEV__).toString(),
    version,
    upgrade,
    productName ?? name
  ])
  const pipe = new FramedStream(IPC)
  shared.__workerPipe = { pipe, bundle }
  return pipe
}

type WorkerState = {
  games: WorkerGame[]
  joining: boolean
  files: Record<string, string | null>
  invites: Record<string, string>
  gameIds: Record<string, string>
  update: { status: UpdateStatus; message?: string }
  error: { action: string; message: string } | null
  send: (request: WorkerRequest) => void
}

let activePipe: FramedStream | null = null

export const useWorker = create<WorkerState>((set) => ({
  games: [],
  joining: false,
  files: {},
  invites: {},
  gameIds: {},
  update: { status: 'idle' },
  error: null,
  send: (request) => {
    if (!activePipe) {
      const message = 'Worker is not running'
      if (request.type === 'applyUpdate') set({ update: { status: 'failed', message } })
      else set({ error: { action: request.type, message } })
      return
    }
    set({ error: null })
    if (request.type === 'applyUpdate') set({ update: { status: 'applying' } })
    activePipe.write(JSON.stringify(request))
  }
}))

// Starts the worker and routes its messages into the store, returns a function that detaches
function startWorker() {
  const pipe = getPipe()
  activePipe = pipe
  const { setState } = useWorker

  const onData = (data: Uint8Array) => {
    let message
    try {
      message = JSON.parse(b4a.toString(data))
    } catch {
      setState({ error: { action: 'parse', message: 'Unreadable message from worker' } })
      return
    }

    switch (message.type) {
      case 'games':
        setState({ games: message.games })
        break
      case 'joining':
        setState({ joining: message.active })
        break
      case 'file':
        setState(({ files }) => ({
          files: { ...files, [`${message.gameId}/${message.key}`]: message.data }
        }))
        break
      case 'gameCreated':
        setState(({ invites, gameIds }) => ({
          invites: { ...invites, [message.ref]: message.invite },
          gameIds: { ...gameIds, [message.ref]: message.id }
        }))
        break
      case 'invite':
        setState(({ invites }) => ({ invites: { ...invites, [message.ref]: message.invite } }))
        break
      case 'error':
        setState({ error: { action: message.action, message: message.message } })
        break
      case 'update':
        setState({ update: { status: message.status, message: message.message } })
        if (message.status === 'applied') {
          reloadAppAsync('Pear update applied').catch((err) => {
            setState({ update: { status: 'failed', message: `Reload failed: ${err.message}` } })
          })
        }
        break
    }
  }
  const onError = (err: Error) => setState({ error: { action: 'pipe', message: err.message } })

  pipe.on('data', onData)
  pipe.on('error', onError)

  return () => {
    activePipe = null
    pipe.off('data', onData)
    pipe.off('error', onError)
  }
}

export function WorkerProvider({ children }: { children: ReactNode }) {
  useEffect(() => startWorker(), [])
  return children
}
