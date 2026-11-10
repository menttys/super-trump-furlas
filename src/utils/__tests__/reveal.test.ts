import { describe, expect, it } from '@jest/globals'

import type { RoundResult } from '../play'
import { getHeadline, getKicker, scoreUpTo } from '../reveal'

const result = (
  outcome: RoundResult['outcome'],
  extra: Partial<RoundResult> = {}
): RoundResult => ({
  round: 1,
  outcome,
  myValue: 0,
  theirValue: 0,
  ...extra
})

describe('getKicker', () => {
  it('names who took the round', () => {
    expect(getKicker(result('win'), 'Ana')).toBe('YOU TAKE THE ROUND')
    expect(getKicker(result('loss'), 'Ana')).toBe('ANA TAKES THE ROUND')
    expect(getKicker(result('draw'), 'Ana')).toBe('TIE · NO POINT')
  })

  it('flags a seal mismatch over the outcome', () => {
    expect(getKicker(result('win', { tampered: 'opponent' }), 'Ana')).toBe(
      'SEAL MISMATCH · NO POINT'
    )
  })
})

describe('getHeadline', () => {
  it('puts the winning value first', () => {
    expect(getHeadline('win', 9, 4)).toBe('9 beats 4')
    expect(getHeadline('loss', 4, 9)).toBe('9 beats 4')
    expect(getHeadline('draw', 5, 5)).toBe('5 ties 5')
  })
})

describe('scoreUpTo', () => {
  it('counts only the rounds up to the one shown', () => {
    const results = [result('win'), result('loss'), result('draw'), result('win')]
    expect(scoreUpTo(results, 3)).toEqual({ mine: 1, theirs: 1 })
    expect(scoreUpTo(results, 4)).toEqual({ mine: 2, theirs: 1 })
  })
})
