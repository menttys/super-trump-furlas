/* global __DEV__ */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { reloadAppAsync } from 'expo-modules-core'
import PearRuntime from 'pear-mobile'
import FramedStream from 'framed-stream'
import b4a from 'b4a'

import bundle from '../worker.bundle.js'
import { version, upgrade, name, productName } from '../../package.json'

export type HandCard = { id: string; name: string; points: number }

export type Entry = { key: string; value: string; hasFile: boolean }

export type WorkerGame = { id: string; writerKey: string; writable: boolean; entries: Entry[] }

export type UpdateStatus =
  'idle' | 'updating' | 'updated' | 'applying' | 'applied' | 'incompatible' | 'failed'

export type WorkerRequest =
  | { type: 'createGame'; ref: string; name: string; playerName: string; cards?: HandCard[] }
  | { type: 'join'; invite: string }
  | { type: 'add'; gameId: string; key: string; value: string; file?: string }
  | { type: 'remove'; gameId: string; key: string }
  | { type: 'getFile'; gameId: string; key: string }
  | { type: 'applyUpdate' }

type WorkerState = {
  games: WorkerGame[]
  joining: boolean
  files: Record<string, string | null>
  invites: Record<string, string>
  update: { status: UpdateStatus; message?: string }
  error: { action: string; message: string } | null
  send: (request: WorkerRequest) => void
}

const WorkerContext = createContext<WorkerState | null>(null)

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

export function WorkerProvider({ children }: { children: ReactNode }) {
  const pipeRef = useRef<FramedStream | null>(null)
  const [games, setGames] = useState<WorkerGame[]>([])
  const [joining, setJoining] = useState(false)
  const [files, setFiles] = useState<WorkerState['files']>({})
  const [invites, setInvites] = useState<WorkerState['invites']>({})
  const [update, setUpdate] = useState<WorkerState['update']>({ status: 'idle' })
  const [error, setError] = useState<WorkerState['error']>(null)

  useEffect(() => {
    const pipe = getPipe()
    pipeRef.current = pipe

    const onData = (data: Uint8Array) => {
      let message
      try {
        message = JSON.parse(b4a.toString(data))
      } catch {
        setError({ action: 'parse', message: 'Unreadable message from worker' })
        return
      }

      switch (message.type) {
        case 'games':
          setGames(message.games)
          break
        case 'joining':
          setJoining(message.active)
          break
        case 'file':
          setFiles((current) => ({
            ...current,
            [`${message.gameId}/${message.key}`]: message.data
          }))
          break
        case 'gameCreated':
          setInvites((current) => ({ ...current, [message.ref]: message.invite }))
          break
        case 'error':
          setError({ action: message.action, message: message.message })
          break
        case 'update':
          setUpdate({ status: message.status, message: message.message })
          if (message.status === 'applied') {
            reloadAppAsync('Pear update applied').catch((err) => {
              setUpdate({ status: 'failed', message: `Reload failed: ${err.message}` })
            })
          }
          break
      }
    }
    const onError = (err: Error) => setError({ action: 'pipe', message: err.message })

    pipe.on('data', onData)
    pipe.on('error', onError)

    return () => {
      pipeRef.current = null
      pipe.off('data', onData)
      pipe.off('error', onError)
    }
  }, [])

  const send = useCallback((request: WorkerRequest) => {
    if (!pipeRef.current) {
      const message = 'Worker is not running'
      if (request.type === 'applyUpdate') setUpdate({ status: 'failed', message })
      else setError({ action: request.type, message })
      return
    }
    setError(null)
    if (request.type === 'applyUpdate') setUpdate({ status: 'applying' })
    pipeRef.current.write(JSON.stringify(request))
  }, [])

  const value = useMemo(
    () => ({ games, joining, files, invites, update, error, send }),
    [games, joining, files, invites, update, error, send]
  )

  return <WorkerContext.Provider value={value}>{children}</WorkerContext.Provider>
}

export function useWorker() {
  const worker = useContext(WorkerContext)
  if (worker === null) throw new Error('useWorker must be used inside WorkerProvider')
  return worker
}
