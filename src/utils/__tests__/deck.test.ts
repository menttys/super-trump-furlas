import { describe, expect, it } from '@jest/globals'

import { dealHand, isDeckLocked, toDeck } from '../deck'

const deck = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, name: id, points: i, author: 'x' }))

describe('dealHand', () => {
  it('gives each player half and together the whole deck', () => {
    const host = dealHand(deck, 'game-1', true)
    const guest = dealHand(deck, 'game-1', false)

    expect(host).toHaveLength(2)
    expect(guest).toHaveLength(2)
    expect([...host, ...guest].map(({ id }) => id).sort()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('deals the same way on both devices for the same game', () => {
    expect(dealHand(deck, 'game-1', true)).toEqual(dealHand(deck, 'game-1', true))
  })
})

describe('saved decks', () => {
  const card = (n: number) => ({
    key: `card:${n}`,
    value: JSON.stringify({
      id: String(n).padStart(2, '0'),
      name: `c${n}`,
      points: n,
      author: 'host'
    }),
    hasFile: false
  })
  const cards = Array.from({ length: 10 }, (_, n) => card(n))
  const game = (locked: boolean) => ({
    key: 'game',
    value: JSON.stringify({ name: 'g', ...(locked ? { deckLocked: true } : {}) }),
    hasFile: false
  })

  it('keeps every card of a locked deck written by the host alone', () => {
    expect(toDeck([game(true), ...cards])).toHaveLength(10)
    expect(isDeckLocked([game(true)])).toBe(true)
  })

  it('still caps a normal deck at half per author', () => {
    expect(toDeck([game(false), ...cards])).toHaveLength(5)
    expect(isDeckLocked([game(false)])).toBe(false)
  })
})
