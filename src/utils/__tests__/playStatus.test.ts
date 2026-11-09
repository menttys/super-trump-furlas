import { describe, expect, it } from '@jest/globals'

import { getPlayStatus, getReadyLabel } from '@/utils/playStatus'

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
