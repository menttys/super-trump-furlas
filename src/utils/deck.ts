import { DECK_SIZE } from '@/hooks/useGames'
import type { Entry, HandCard } from '@/hooks/useWorker'

export const CARD_PREFIX = 'card:'
// Each player adds half of the deck, then the shuffled deck is dealt back in halves
export const HALF_DECK = DECK_SIZE / 2

export type DeckCard = HandCard & { author: string }

const GAME_KEY = 'game'

// A game started from a saved deck arrives with all its cards, written by the host alone
export function isDeckLocked(entries: Entry[]): boolean {
  const entry = entries.find(({ key }) => key === GAME_KEY)
  if (!entry) return false
  try {
    return JSON.parse(entry.value)?.deckLocked === true
  } catch {
    return false
  }
}

// Cards are single records so both players can add to the deck without overwriting each other
export function cardKey(id: string) {
  return `${CARD_PREFIX}${id}`
}

function parseValues(value: unknown): Record<string, number> | null {
  if (!value || typeof value !== 'object') return null
  const entries = Object.entries(value).filter(([, v]) => typeof v === 'number')
  return Object.fromEntries(entries) as Record<string, number>
}

// Vault records come from another device, so a bad one is skipped. Two players adding the last
// card at once can overshoot, so each player keeps their first HALF_DECK cards by id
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
        const values = parseValues(card.values)
        cards.push({
          id: card.id,
          name: card.name,
          points: card.points,
          author: card.author,
          ...(entry.hasFile ? { hasPhoto: true } : {}),
          ...(values && typeof card.overall === 'number' ? { values, overall: card.overall } : {})
        })
      }
    } catch {
      // ignore
    }
  }
  const perAuthor = new Map<string, number>()
  const locked = isDeckLocked(entries)
  return cards
    .sort((a, b) => a.id.localeCompare(b.id))
    .filter(({ author }) => {
      if (locked) return true
      const count = perAuthor.get(author) ?? 0
      perAuthor.set(author, count + 1)
      return count < HALF_DECK
    })
    .slice(0, DECK_SIZE)
}

function seeded(seed: string) {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  let state = h >>> 0
  // mulberry32
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Both devices shuffle the same sorted deck with the game id as seed, so they agree on the deal
// without talking: the host takes the first half, the guest the second
export function dealHand(deck: DeckCard[], gameId: string, isHost: boolean): DeckCard[] {
  const shuffled = [...deck]
  const random = seeded(gameId)
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  const half = shuffled.length / 2
  return isHost ? shuffled.slice(0, half) : shuffled.slice(half)
}
