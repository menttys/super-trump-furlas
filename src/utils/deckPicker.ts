import type { SavedDeck } from '@/hooks/useWorker'
import type { StatDef } from '@/utils/stats'

export enum DeckSort {
  RECENT = 'Recent',
  AZ = 'A–Z',
  MOST_PLAYED = 'Most played'
}

export const DECK_SORTS = [DeckSort.RECENT, DeckSort.AZ, DeckSort.MOST_PLAYED]

const byName = (a: SavedDeck, b: SavedDeck) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })

const COMPARATORS: Record<DeckSort, (a: SavedDeck, b: SavedDeck) => number> = {
  [DeckSort.RECENT]: (a, b) => b.playedAt - a.playedAt,
  [DeckSort.AZ]: byName,
  [DeckSort.MOST_PLAYED]: (a, b) => b.plays - a.plays || b.playedAt - a.playedAt
}

// Search matches the deck name or any of its stat names, ignoring case
export function pickableDecks(decks: SavedDeck[], query: string, sort: DeckSort): SavedDeck[] {
  const needle = query.trim().toLowerCase()
  const matches = needle
    ? decks.filter(
        ({ name, stats }) =>
          name.toLowerCase().includes(needle) ||
          (stats ?? []).some((stat) => stat.name.toLowerCase().includes(needle))
      )
    : decks
  return [...matches].sort(COMPARATORS[sort])
}

const OVERALL_ABBREVIATION = 'OVR'

// "Fuel, Overhead" → "FUE · OVE · OVR": a short preview of what a deck plays on
export function statAbbreviations(stats: StatDef[] | undefined): string {
  return [
    ...(stats ?? []).map((stat) => stat.name.trim().slice(0, 3).toUpperCase()),
    OVERALL_ABBREVIATION
  ].join(' · ')
}
