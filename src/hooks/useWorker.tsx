/* global __DEV__ */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { reloadAppAsync } from 'expo-modules-core'
import PearRuntime from 'pear-mobile'
import FramedStream from 'framed-stream'
import b4a from 'b4a'

import bundle from '../worker.bundle.js'
import { version, upgrade, name, productName } from '../../package.json'

export type Entry = { key: string; value: string; hasFile: boolean }

export type Session =
  | { status: 'loading' | 'none' | 'pairing' }
  | { status: 'open'; key: string; writerKey: string; writable: boolean }

export type UpdateStatus =
  'idle' | 'updating' | 'updated' | 'applying' | 'applied' | 'incompatible' | 'failed'

export type WorkerRequest =
  | { type: 'host' }
  | { type: 'pair'; invite: string }
  | { type: 'add'; key: string; value: string; file?: string }
  | { type: 'remove'; key: string }
  | { type: 'getFile'; key: string }
  | { type: 'createInvite'; readOnly?: boolean }
  | { type: 'applyUpdate' }

type WorkerState = {
  session: Session
  entries: Entry[]
  files: Record<string, string | null>
  invite: { invite: string; readOnly: boolean } | null
  update: { status: UpdateStatus; message?: string }
  error: { action: string; message: string } | null
  send: (request: WorkerRequest) => void
}

const WorkerContext = createContext<WorkerState | null>(null)

// The worklet owns the Corestore directories and holds their file locks, and it cannot be
// stopped from JS. Starting a second one (Fast Refresh remounts the provider) fails with
// "File descriptor could not be locked", so one pipe is shared for the life of the JS runtime
let sharedPipe: FramedStream | null = null

function getPipe() {
  if (sharedPipe) return sharedPipe
  const IPC = PearRuntime.run('/worker.bundle', bundle, [
    (!__DEV__).toString(),
    version,
    upgrade,
    productName ?? name
  ])
  sharedPipe = new FramedStream(IPC)
  return sharedPipe
}

export function WorkerProvider({ children }: { children: ReactNode }) {
  const pipeRef = useRef<FramedStream | null>(null)
  const [session, setSession] = useState<Session>({ status: 'loading' })
  const [entries, setEntries] = useState<Entry[]>([])
  const [files, setFiles] = useState<WorkerState['files']>({})
  const [invite, setInvite] = useState<WorkerState['invite']>(null)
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
        case 'session': {
          const { type: _type, ...next } = message
          setSession(next)
          break
        }
        case 'entries':
          setEntries(message.entries)
          break
        case 'file':
          setFiles((current) => ({ ...current, [message.key]: message.data }))
          break
        case 'invite':
          setInvite({ invite: message.invite, readOnly: message.readOnly })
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
    if (request.type === 'applyUpdate') setUpdate({ status: 'applying' })
    pipeRef.current.write(JSON.stringify(request))
  }, [])

  const value = useMemo(
    () => ({ session, entries, files, invite, update, error, send }),
    [session, entries, files, invite, update, error, send]
  )

  return <WorkerContext.Provider value={value}>{children}</WorkerContext.Provider>
}

export function useWorker() {
  const worker = useContext(WorkerContext)
  if (worker === null) throw new Error('useWorker must be used inside WorkerProvider')
  return worker
}
