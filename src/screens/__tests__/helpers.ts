import { jest } from '@jest/globals'

import { useWorker } from '@/hooks/useWorker'
import type { WorkerGame } from '@/hooks/useWorker'

export const navigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  popTo: jest.fn(),
  reset: jest.fn()
}

export const route = { params: {} as Record<string, unknown> }

export const ME = 'me-key'
export const THEM = 'them-key'

export const entry = (key: string, value: object) => ({
  key,
  value: JSON.stringify(value),
  hasFile: false
})

export const card = (id: string, points: number, author = ME) =>
  entry(`card:${id}`, { id, name: `Card ${id}`, points, author })

export const pick = (round: number, writerKey: string, cardId: string) =>
  entry(`pick:${round}:${writerKey}`, { cardId })

export const makeGame = (overrides: Partial<WorkerGame> = {}): WorkerGame => ({
  id: 'game-1',
  writerKey: ME,
  hostKey: ME,
  writable: true,
  compromised: false,
  players: [],
  entries: [entry('game', { name: 'Derby', host: 'Host', hostWriterKey: ME })],
  ...overrides
})

export function mockWorker(state: Record<string, unknown> = {}) {
  const send = jest.fn()
  ;(useWorker as unknown as jest.Mock).mockReturnValue({
    games: [],
    templates: [],
    gamesLoaded: true,
    joining: false,
    invites: {},
    gameIds: {},
    results: {},
    files: {},
    update: { status: 'idle' },
    error: null,
    send,
    ...state
  })
  return send
}
