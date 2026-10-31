import { describe, expect, it } from '@jest/globals'

import { dealHand } from '../deck'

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
