/* global __DEV__ */

import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { create } from 'zustand'
import { reloadAppAsync } from 'expo-modules-core'
// PearRuntime is used to run the worker bundle in a separate process.
import PearRuntime from 'pear-mobile'
// This hook manages the worker process and communication with it via a framed stream pipe to map data back.
import FramedStream from 'framed-stream'
// buffer to array
import b4a from 'b4a'

// Cold app start: a new worklet starts, using the bundle that’s built into the app.
// Fast Refresh (saving a file in dev): no new worklet. The existing pipe is reused. If the bundle changed, you see “Worker bundle changed, relaunch the app to run it”.
// Changing worker code: you need to rebuild the bundle, then fully relaunch the app.
// A screen re - rendering or remounting: nothing happens to the worker.

import type { StatDef } from '@/utils/stats'

import bundle from '../worker.bundle.js'
import { version, upgrade, name, productName } from '../../package.json'

// `points` is the value a card is compared on. With custom stats it mirrors `overall`, so screens
// that only know a single value keep working; `values` holds one number per custom stat id
export type HandCard = {
  id: string
  name: string
  points: number
  values?: Record<string, number>
  overall?: number
  // The card has a photo stored as a file on its vault record
  hasPhoto?: boolean
}

export type Entry = { key: string; value: string; hasFile: boolean }

export type InviteRole = 'player' | 'viewer'

export type WorkerPlayer = {
  writerKey: string
  name: string
  role: InviteRole
  code: string
  confirmed: boolean
  peerConfirmed: boolean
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

export type SavedDeck = {
  id: string
  name: string
  stats?: StatDef[]
  savedAt: number
  // Games started from this deck, and when the last one started (savedAt until then)
  plays: number
  playedAt: number
  count: number
  cards: { id: string; name: string }[]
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
      stats?: StatDef[]
      deck?: HandCard[]
      // The game a rematch `deck` comes from, so the worker can copy the card photos
      sourceGameId?: string
      role?: InviteRole
      // Starts the game from a saved deck: all cards are seeded and the guest adds none
      templateId?: string
    }
  | { type: 'listTemplates' }
  | { type: 'sync' }
  | { type: 'saveTemplate'; gameId: string; ref?: string }
  | { type: 'deleteTemplate'; templateId: string; ref?: string }
  | { type: 'createInvite'; ref: string; gameId: string; role: InviteRole }
  | { type: 'confirmPlayer'; gameId: string; writerKey: string }
  | { type: 'rejectPlayer'; gameId: string; writerKey: string }
  | { type: 'leaveGame'; gameId: string; ref?: string }
  | { type: 'join'; invite: string; playerName: string }
  | { type: 'add'; gameId: string; key: string; value: string; file?: string; ref?: string }
  | { type: 'remove'; gameId: string; key: string; ref?: string }
  | { type: 'getFile'; gameId: string; key: string }
  | { type: 'applyUpdate' }

export type AckAction = 'add' | 'remove' | 'leaveGame' | 'saveTemplate' | 'deleteTemplate'

export type RequestResult = {
  status: 'pending' | 'done' | 'error'
  action: AckAction
  message?: string
}

export type Toast = { id: number; kind: 'success' | 'error'; message: string }

const TOAST_MESSAGES: Record<AckAction, { done?: string; error: string }> = {
  add: { done: 'Card added', error: 'Could not add card' },
  remove: { done: 'Card removed', error: 'Could not remove card' },
  leaveGame: { error: 'Could not leave game' },
  saveTemplate: { done: 'Deck saved', error: 'Could not save deck' },
  deleteTemplate: { done: 'Deck deleted', error: 'Could not delete deck' }
}

// The worklet owns the Corestore directories and holds their file locks, and it cannot be
// stopped through pear-mobile. Starting a second one fails with "File descriptor could not be
// locked", and Fast Refresh re-runs this module when it or an import changes (package.json, the
// worker bundle), so the pipe lives on globalThis to outlast those re-runs
// DEV MODE ONLY PROBLEM
// if we want it to update we could use REF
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

  // Start the worker bundle and create the IPC (inter process communication) pipe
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
  templates: SavedDeck[]
  // Every vault has opened and the first full games and templates lists have arrived
  ready: boolean
  joining: boolean
  files: Record<string, string | null>
  invites: Record<string, string>
  gameIds: Record<string, string>
  results: Record<string, RequestResult>
  toast: Toast | null
  update: { status: UpdateStatus; message?: string }
  error: { action: string; message: string } | null
  send: (request: WorkerRequest) => void
  dismissToast: (id: number) => void
}

let activePipe: FramedStream | null = null
let toastId = 0

function trackedRequest(request: WorkerRequest) {
  const tracked = ['add', 'remove', 'leaveGame', 'saveTemplate', 'deleteTemplate']
  if (!tracked.includes(request.type) || !('ref' in request)) return null
  return request.ref ? { ref: request.ref, action: request.type as AckAction } : null
}

// A request settles once, and its toast lives here so the outcome is still reported when the
// screen that asked has already closed
function settle(ref: string, status: 'done' | 'error', message?: string) {
  useWorker.setState(({ results, toast }) => {
    const result = results[ref]
    if (result?.status !== 'pending') return {}
    const toastMessage = TOAST_MESSAGES[result.action][status]
    return {
      results: { ...results, [ref]: { ...result, status, message } },
      toast: toastMessage
        ? {
            id: ++toastId,
            kind: status === 'done' ? 'success' : 'error',
            message: toastMessage
          }
        : toast
    }
  })
}

export const useWorker = create<WorkerState>((set) => ({
  games: [],
  templates: [],
  ready: false,
  joining: false,
  files: {},
  invites: {},
  gameIds: {},
  results: {},
  toast: null,
  update: { status: 'idle' },
  error: null,
  send: (request) => {
    const tracked = trackedRequest(request)
    if (tracked) {
      set(({ results }) => ({
        results: { ...results, [tracked.ref]: { status: 'pending', action: tracked.action } }
      }))
    }
    if (!activePipe) {
      const message = 'Worker is not running'
      if (tracked) settle(tracked.ref, 'error', message)
      else if (request.type === 'applyUpdate') set({ update: { status: 'failed', message } })
      else set({ error: { action: request.type, message } })
      return
    }
    set({ error: null })
    if (request.type === 'applyUpdate') set({ update: { status: 'applying' } })
    activePipe.write(JSON.stringify(request))
  },
  dismissToast: (id) => set(({ toast }) => (toast?.id === id ? { toast: null } : {}))
}))

// Starts the worker and routes its messages into the store, returns a function that detaches
function startWorker() {
  const pipe = getPipe()
  activePipe = pipe
  const { setState } = useWorker

  // Ask for the full games and saved decks lists; the worker answers once every vault has opened
  // and ends with `ready`, so screens show their skeletons until then instead of filling in piecemeal
  pipe.write(JSON.stringify({ type: 'sync' }))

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
      case 'templates':
        setState({ templates: message.templates })
        break
      case 'ready':
        setState({ ready: true })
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
      case 'done':
        settle(message.ref, 'done')
        break
      case 'error':
        // Only tracked requests answer per ref: the others, createGame included, are read from
        // the shared error, and a card's failure must not show up on another screen through it
        if (message.ref && useWorker.getState().results[message.ref]) {
          settle(message.ref, 'error', message.message)
        } else {
          setState({ error: { action: message.action, message: message.message } })
        }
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
  // No answer can arrive over a broken pipe, so nothing should keep waiting for one
  const onError = (err: Error) => {
    // ready too, so screens leave their skeletons for their empty and error states
    setState({ error: { action: 'pipe', message: err.message }, ready: true })
    for (const ref of Object.keys(useWorker.getState().results)) settle(ref, 'error', err.message)
  }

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
