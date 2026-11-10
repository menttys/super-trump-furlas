import { describe, expect, it } from '@jest/globals'

import type { WorkerGame, WorkerPlayer } from '@/hooks/useWorker'
import {
  getHandLabel,
  getHostCheck,
  getPlayStatus,
  getReadyLabel,
  statValue
} from '@/utils/playStatus'
import type { PlayableStat } from '@/utils/stats'

const base = {
  locked: false,
  custom: false,
  iLead: false,
  confirmed: false,
  waitingForLead: false,
  opponentPicked: false,
  opponentName: 'Ana'
}

describe('getPlayStatus', () => {
  it('reports both cards in once locked', () => {
    expect(getPlayStatus({ ...base, locked: true }).status).toBe('Both cards are in')
  })

  it('tells the leader what the opponent sees', () => {
    const lead = { ...base, custom: true, iLead: true, statName: 'Speed' }
    expect(getPlayStatus({ ...lead, confirmed: true }).status).toBe('Ana sees Speed')
    expect(getPlayStatus(lead).status).toBe('Ana is waiting for your lead')
  })

  it('covers the follower and the default waits', () => {
    expect(getPlayStatus({ ...base, waitingForLead: true }).status).toBe(
      'Ana is choosing the stat…'
    )
    expect(getPlayStatus({ ...base, opponentPicked: true }).status).toBe(
      'Ana sealed a card and is playing'
    )
    expect(getPlayStatus(base).status).toBe('Ana is choosing…')
  })
})

describe('getReadyLabel', () => {
  it('picks the label for each state', () => {
    expect(getReadyLabel(true, true, 'Speed')).toBe('Both ready · revealing…')
    expect(getReadyLabel(false, true, 'Speed')).toBe('Play Speed · Ready')
    expect(getReadyLabel(false, false, 'Speed')).toBe('Ready')
  })
})

const speed: PlayableStat = { id: 'speed', name: 'Speed', abbr: 'SPE', lowerWins: false }

describe('statValue', () => {
  it('shows points without a stat and the stat value with one', () => {
    const card = { points: 7, values: { speed: 3 } }
    expect(statValue(card, null)).toBe(7)
    expect(statValue(card, speed)).toBe(3)
  })
})

describe('getHandLabel', () => {
  it('names the active stat', () => {
    expect(getHandLabel(speed)).toBe('Your hand · showing Speed')
    expect(getHandLabel(null)).toBe('Your hand · used cards are greyed out')
  })
})

describe('getHostCheck', () => {
  const player: WorkerPlayer = {
    writerKey: 'guest',
    name: 'Ana',
    role: 'player',
    code: '123',
    confirmed: false,
    peerConfirmed: false
  }
  const game = {
    id: 'g',
    writerKey: 'guest',
    hostKey: 'host',
    writable: true,
    compromised: false,
    players: [player],
    entries: []
  } as unknown as WorkerGame

  it('finds the unconfirmed check for a guest', () => {
    expect(getHostCheck(game)?.code).toBe('123')
  })

  it('skips the host and confirmed checks', () => {
    expect(getHostCheck({ ...game, writerKey: 'host' })).toBeUndefined()
    expect(getHostCheck({ ...game, players: [{ ...player, confirmed: true }] })).toBeUndefined()
  })
})
