import { describe, expect, it } from '@jest/globals'

import type { SavedDeck } from '@/hooks/useWorker'

import { DeckSort, pickableDecks, statAbbreviations } from '../deckPicker'

const deck = (id: string, name: string, plays: number, playedAt: number): SavedDeck => ({
  id,
  name,
  stats: [{ id: 'speed', name: 'Speed', lowerWins: false }],
  savedAt: 0,
  plays,
  playedAt,
  count: 10,
  cards: []
})

const decks = [
  deck('a', 'classic cars', 1, 30),
  deck('b', 'Aviões', 5, 10),
  deck('c', 'Dogs', 5, 20)
]
const ids = (list: SavedDeck[]) => list.map(({ id }) => id)

describe('pickableDecks', () => {
  it('sorts by last played, name, or play count', () => {
    expect(ids(pickableDecks(decks, '', DeckSort.RECENT))).toEqual(['a', 'c', 'b'])
    expect(ids(pickableDecks(decks, '', DeckSort.AZ))).toEqual(['b', 'a', 'c'])
    expect(ids(pickableDecks(decks, '', DeckSort.MOST_PLAYED))).toEqual(['c', 'b', 'a'])
  })

  it('searches deck and stat names ignoring case', () => {
    expect(ids(pickableDecks(decks, ' DOG ', DeckSort.RECENT))).toEqual(['c'])
    expect(pickableDecks(decks, 'speed', DeckSort.RECENT)).toHaveLength(3)
    expect(pickableDecks(decks, 'zebra', DeckSort.RECENT)).toEqual([])
  })
})

describe('statAbbreviations', () => {
  it('shortens each stat and ends with Overall', () => {
    expect(
      statAbbreviations([
        { id: 'f', name: 'fuel', lowerWins: false },
        { id: 'o', name: 'Overhead', lowerWins: true }
      ])
    ).toBe('FUE · OVE · OVR')
    expect(statAbbreviations(undefined)).toBe('OVR')
  })
})
