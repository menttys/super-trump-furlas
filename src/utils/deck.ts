import { DECK_SIZE } from '@/hooks/useGames'
import type { Entry, HandCard } from '@/hooks/useWorker'

export const CARD_PREFIX = 'card:'

export type DeckCard = HandCard & { author: string }

// Cards are single records so both players can add to the deck without overwriting each other
export function cardKey(id: string) {
  return `${CARD_PREFIX}${id}`
}

// Vault records come from another device, so a bad one is skipped. Two players adding the last
// card at once can overshoot, so the deck keeps the first DECK_SIZE by id
export function toDeck(entries: Entry[]): DeckCard[] {
  const cards: DeckCard[] = []
  for (const entry of entries) {
    if (!entry.key.startsWith(CARD_PREFIX)) continue
    try {
      const card = JSON.parse(entry.value)
      if (
        card &&
        typeof card.id === 'string' &&
        typeof card.name === 'string' &&
        typeof card.points === 'number'
      ) {
        cards.push({ id: card.id, name: card.name, points: card.points, author: card.author })
      }
    } catch {
      // ignore
    }
  }
  return cards.sort((a, b) => a.id.localeCompare(b.id)).slice(0, DECK_SIZE)
}
