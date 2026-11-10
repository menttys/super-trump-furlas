import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import React from 'react'
import { act, render } from '@testing-library/react-native'
import { reloadAppAsync } from 'expo-modules-core'
import PearRuntime from 'pear-mobile'
import FramedStream from 'framed-stream'

import { useWorker, WorkerProvider } from '../useWorker'

jest.mock('expo-modules-core', () => ({ reloadAppAsync: jest.fn() }))
jest.mock('pear-mobile', () => ({ __esModule: true, default: { run: jest.fn(() => 'ipc') } }))
jest.mock('b4a', () => ({ toString: (data: unknown) => String(data) }))
jest.mock('../../worker.bundle.js', () => 'bundle-contents', { virtual: true })
jest.mock('../../../package.json', () => ({
  version: '1.2.3',
  upgrade: 'pear://upgrade',
  name: 'pkg-name',
  productName: 'Product'
}))
jest.mock('framed-stream', () => {
  const { EventEmitter } = require('events')
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => {
      const pipe = new EventEmitter()
      pipe.write = jest.fn()
      pipe.destroy = jest.fn()
      return pipe
    })
  }
})

const initialState = useWorker.getState()

// The pipe is cached on globalThis, so the first mount creates the only FramedStream
const mount = () => render(<WorkerProvider>{null}</WorkerProvider>)
const getPipe = () => (globalThis as any).__workerPipe.pipe
const emit = (message: unknown) =>
  act(() => Promise.resolve(void getPipe().emit('data', JSON.stringify(message))))

beforeEach(() => {
  delete (globalThis as any).__workerPipe
  useWorker.setState(initialState, true)
})

describe('send without a running worker', () => {
  it('sets an error for a regular request', () => {
    useWorker.getState().send({ type: 'remove', gameId: 'g', key: 'k' })
    expect(useWorker.getState().error).toEqual({
      action: 'remove',
      message: 'Worker is not running'
    })
  })

  it('fails the update for applyUpdate', () => {
    useWorker.getState().send({ type: 'applyUpdate' })
    expect(useWorker.getState().update).toEqual({
      status: 'failed',
      message: 'Worker is not running'
    })
  })
})

describe('WorkerProvider', () => {
  it('starts the Bare worklet once with the package identity', async () => {
    await mount()
    expect(PearRuntime.run).toHaveBeenCalledWith('/worker.bundle', 'bundle-contents', [
      'false',
      '1.2.3',
      'pear://upgrade',
      'Product'
    ])
    expect(FramedStream).toHaveBeenCalledWith('ipc')
  })

  it('reuses the pipe stored on globalThis', async () => {
    await (await mount()).unmount()
    await mount()
    expect(PearRuntime.run).toHaveBeenCalledTimes(1)
  })

  it('writes requests to the pipe as JSON', async () => {
    await mount()
    const request = { type: 'join', invite: 'abc', playerName: 'Ana' } as const
    useWorker.getState().send(request)
    expect(getPipe().write).toHaveBeenCalledWith(JSON.stringify(request))
  })

  it('marks the update as applying on applyUpdate', async () => {
    await mount()
    await act(() => Promise.resolve(useWorker.getState().send({ type: 'applyUpdate' })))
    expect(useWorker.getState().update.status).toBe('applying')
  })

  it('detaches listeners and stops sending on unmount', async () => {
    const { unmount } = await mount()
    const pipe = getPipe()
    await unmount()
    // Asking for the full lists on start is the only write before the unmount
    expect(pipe.write).toHaveBeenCalledWith(JSON.stringify({ type: 'sync' }))
    jest.mocked(pipe.write).mockClear()
    expect(pipe.listenerCount('data')).toBe(0)
    expect(pipe.listenerCount('error')).toBe(0)
    useWorker.getState().send({ type: 'remove', gameId: 'g', key: 'k' })
    expect(pipe.write).not.toHaveBeenCalled()
    expect(useWorker.getState().error?.message).toBe('Worker is not running')
  })
})

describe('incoming messages', () => {
  beforeEach(async () => {
    await mount()
  })

  it('stores games', async () => {
    const games = [{ id: 'g1', writerKey: 'w', writable: true, entries: [] }]
    await emit({ type: 'games', games })
    expect(useWorker.getState().games).toEqual(games)
  })

  it('is ready only once the worker says every game has loaded', async () => {
    await emit({ type: 'games', games: [] })
    expect(useWorker.getState().ready).toBe(false)
    await emit({ type: 'ready' })
    expect(useWorker.getState().ready).toBe(true)
  })

  it('tracks joining', async () => {
    await emit({ type: 'joining', active: true })
    expect(useWorker.getState().joining).toBe(true)
  })

  it('stores files by game and key', async () => {
    await emit({ type: 'file', gameId: 'g1', key: 'card', data: 'base64' })
    expect(useWorker.getState().files).toEqual({ 'g1/card': 'base64' })
  })

  it('stores invite and game id by ref', async () => {
    await emit({ type: 'gameCreated', ref: 'r1', invite: 'inv', id: 'g1' })
    expect(useWorker.getState().invites).toEqual({ r1: 'inv' })
    expect(useWorker.getState().gameIds).toEqual({ r1: 'g1' })
  })

  it('stores worker errors', async () => {
    await emit({ type: 'error', action: 'join', message: 'bad invite' })
    expect(useWorker.getState().error).toEqual({ action: 'join', message: 'bad invite' })
  })

  it('stores update status without reloading', async () => {
    await emit({ type: 'update', status: 'updating', message: 'downloading' })
    expect(useWorker.getState().update).toEqual({ status: 'updating', message: 'downloading' })
    expect(reloadAppAsync).not.toHaveBeenCalled()
  })

  it('reloads the app once an update is applied', async () => {
    jest.mocked(reloadAppAsync).mockResolvedValue(undefined)
    await emit({ type: 'update', status: 'applied' })
    expect(reloadAppAsync).toHaveBeenCalledWith('Pear update applied')
  })

  it('marks the update failed when the reload rejects', async () => {
    jest.mocked(reloadAppAsync).mockRejectedValue(new Error('boom'))
    await emit({ type: 'update', status: 'applied' })
    await act(() => Promise.resolve())
    expect(useWorker.getState().update).toEqual({
      status: 'failed',
      message: 'Reload failed: boom'
    })
  })

  it('reports unreadable messages', async () => {
    await act(() => Promise.resolve(void getPipe().emit('data', 'not json')))
    expect(useWorker.getState().error).toEqual({
      action: 'parse',
      message: 'Unreadable message from worker'
    })
  })

  it('reports pipe errors', async () => {
    await act(() => Promise.resolve(void getPipe().emit('error', new Error('pipe broke'))))
    expect(useWorker.getState().error).toEqual({ action: 'pipe', message: 'pipe broke' })
  })
})

describe('tracked requests', () => {
  const request = { type: 'add', ref: 'r1', gameId: 'g', key: 'k', value: 'v' } as const

  it('fails right away without a running worker, so nothing waits forever', () => {
    useWorker.getState().send(request)
    expect(useWorker.getState().results.r1).toEqual({
      status: 'error',
      action: 'add',
      message: 'Worker is not running'
    })
    expect(useWorker.getState().error).toBeNull()
  })

  describe('with a worker', () => {
    beforeEach(async () => {
      await mount()
      await act(() => Promise.resolve(useWorker.getState().send(request)))
    })

    it('goes from pending to done with a toast', async () => {
      expect(useWorker.getState().results.r1.status).toBe('pending')
      await emit({ type: 'done', ref: 'r1', action: 'add' })
      expect(useWorker.getState().results.r1.status).toBe('done')
      expect(useWorker.getState().toast).toMatchObject({ kind: 'success', message: 'Card added' })
    })

    it('keeps a tracked failure out of the shared error', async () => {
      await emit({ type: 'error', ref: 'r1', action: 'add', message: 'boom' })
      expect(useWorker.getState().results.r1).toMatchObject({ status: 'error', message: 'boom' })
      expect(useWorker.getState().toast).toMatchObject({
        kind: 'error',
        message: 'Could not add card'
      })
      expect(useWorker.getState().error).toBeNull()
    })

    it('fails what is pending when the pipe breaks', async () => {
      await act(() => Promise.resolve(void getPipe().emit('error', new Error('pipe broke'))))
      expect(useWorker.getState().results.r1).toMatchObject({
        status: 'error',
        message: 'pipe broke'
      })
    })
  })

  it('leaves a request without a ref untracked', async () => {
    await mount()
    await act(() =>
      Promise.resolve(useWorker.getState().send({ type: 'remove', gameId: 'g', key: 'k' }))
    )
    expect(useWorker.getState().results).toEqual({})
    await emit({ type: 'error', action: 'remove', message: 'boom' })
    expect(useWorker.getState().error).toEqual({ action: 'remove', message: 'boom' })
    expect(useWorker.getState().toast).toBeNull()
  })

  it('reports a createGame failure through the shared error even with a ref', async () => {
    await mount()
    await emit({ type: 'error', ref: 'c1', action: 'createGame', message: 'boom' })
    expect(useWorker.getState().error).toEqual({ action: 'createGame', message: 'boom' })
  })

  it('sends no toast for a confirmed leave', async () => {
    await mount()
    await act(() =>
      Promise.resolve(useWorker.getState().send({ type: 'leaveGame', ref: 'l1', gameId: 'g' }))
    )
    await emit({ type: 'done', ref: 'l1', action: 'leaveGame' })
    expect(useWorker.getState().results.l1.status).toBe('done')
    expect(useWorker.getState().toast).toBeNull()
  })
})
