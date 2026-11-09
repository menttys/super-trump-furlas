import { describe, expect, it } from '@jest/globals'

import {
  compare,
  leaderFor,
  parseStats,
  playableStats,
  statAbbr,
  statId,
  validateStatName
} from '../stats'

const pace = { id: 'pace', name: 'Pace', lowerWins: false }

describe('validateStatName', () => {
  it('rejects blank, long, duplicate and reserved names', () => {
    expect(validateStatName('  ', [])).toBeTruthy()
    expect(validateStatName('x'.repeat(17), [])).toBeTruthy()
    expect(validateStatName(' pace ', [pace])).toBeTruthy()
    expect(validateStatName('Overall', [])).toBeTruthy()
  })

  it('accepts a new name', () => {
    expect(validateStatName('Passing', [pace])).toBeNull()
  })
})

describe('statId / statAbbr', () => {
  it('slugs the name and keeps ids unique', () => {
    expect(statId('Long Range!', [])).toBe('long-range')
    expect(statId('Pace', [pace])).toBe('pace-2')
    expect(statAbbr(' Shooting ')).toBe('SHO')
  })
})

describe('parseStats', () => {
  it('drops bad, duplicate and Overall entries and caps at four', () => {
    const raw = [
      pace,
      pace,
      { id: 'overall', name: 'Overall' },
      { id: 1 },
      null,
      ...['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, name: id, lowerWins: true }))
    ]
    expect(parseStats(raw).map(({ id }) => id)).toEqual(['pace', 'a', 'b', 'c'])
    expect(parseStats('nope')).toEqual([])
  })
})

describe('playableStats', () => {
  it('adds Overall last with abbreviations', () => {
    expect(playableStats([pace]).map(({ abbr }) => abbr)).toEqual(['PAC', 'OVE'])
  })
})

describe('compare', () => {
  it('higher wins by default', () => {
    expect(compare(91, 78, false)).toBe(1)
    expect(compare(78, 91, false)).toBe(-1)
  })

  it('lower wins when the stat says so', () => {
    expect(compare(10, 20, true)).toBe(1)
    expect(compare(20, 10, true)).toBe(-1)
  })

  it('scores nothing on a tie', () => {
    expect(compare(5, 5, true)).toBe(0)
  })
})

describe('leaderFor', () => {
  it('alternates, host first', () => {
    expect([1, 2, 3, 4, 5].map(leaderFor)).toEqual(['host', 'guest', 'host', 'guest', 'host'])
  })
})
