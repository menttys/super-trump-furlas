import type { Entry, HandCard, WorkerGame } from '@/hooks/useWorker'
import { DECK_SIZE } from '@/hooks/useGames'
import { dealHand, toDeck } from '@/utils/deck'

const GAME_KEY = 'game'
const PLAYER_PREFIX = 'player:'
const HAND_PREFIX = 'hand:'
const PICK_PREFIX = 'pick:'

export type RoundResult = {
  round: number
  mine?: HandCard
  theirs?: HandCard
  outcome: 'win' | 'loss' | 'draw'
}

export type PlayState = {
  name: string
  opponent?: string
  hand: HandCard[]
  round: number
  myScore: number
  opponentScore: number
  // One result per completed round, in play order
  results: RoundResult[]
  // Card id -> the round it was played in
  usedRounds: Map<string, number>
  myPickId: string | null
  opponentPicked: boolean
  // The pick is locked once the opponent has picked too
  locked: boolean
  pickKey: string
}

// Vault records come from another device, so a bad one must not crash the screen
function parse<T>(entry: Entry | undefined): Partial<T> | null {
  if (!entry) return null
  try {
    return JSON.parse(entry.value)
  } catch {
    return null
  }
}

export const pickKey = (round: number, writerKey: string) => `${PICK_PREFIX}${round}:${writerKey}`

export function toPlayState({ id, writerKey, entries }: WorkerGame): PlayState {
  const meta = parse<{ name: string; host: string; hostWriterKey: string }>(
    entries.find(({ key }) => key === GAME_KEY)
  )
  const isHost = meta?.hostWriterKey === writerKey
  const guest = parse<{ name: string }>(entries.find(({ key }) => key.startsWith(PLAYER_PREFIX)))
  // Both players add to one shared deck; games made before that kept the deck in a host hand
  const deck = toDeck(entries)
  const handEntry =
    entries.find(({ key }) => key === `${HAND_PREFIX}${writerKey}`) ??
    entries.find(({ key }) => key.startsWith(HAND_PREFIX))
  // The deck is dealt once both players have added their half
  const hand = deck.length
    ? deck.length >= DECK_SIZE
      ? dealHand(deck, id, isHost)
      : deck
    : (parse<{ cards: HandCard[] }>(handEntry)?.cards ?? []).filter(
        (card) => card && typeof card.id === 'string' && typeof card.points === 'number'
      )

  // picks[round] = { writerKey: cardId }
  const picks = new Map<number, Map<string, string>>()
  for (const entry of entries) {
    if (!entry.key.startsWith(PICK_PREFIX)) continue
    const [round, key] = entry.key.slice(PICK_PREFIX.length).split(':')
    const cardId = parse<{ cardId: string }>(entry)?.cardId
    if (!cardId || !key || !Number.isInteger(Number(round))) continue
    const byWriter = picks.get(Number(round)) ?? new Map()
    byWriter.set(key, cardId)
    picks.set(Number(round), byWriter)
  }

  // A round is complete once both players have picked
  let round = 1
  let myScore = 0
  let opponentScore = 0
  const usedRounds = new Map<string, number>()
  const results: RoundResult[] = []
  // Every hand is searched, mine included: the guest plays the host's deck, so the host
  // has to find the guest's cards in their own hand
  const opponentCards = new Map([
    ...deck.map((c) => [c.id, c] as const),
    ...entries
      .filter(({ key }) => key.startsWith(HAND_PREFIX))
      .flatMap((entry) => parse<{ cards: HandCard[] }>(entry)?.cards ?? [])
      .map((c) => [c.id, c] as const)
  ])
  while (picks.get(round)?.size === 2) {
    const byWriter = picks.get(round)!
    const mine = byWriter.get(writerKey)
    const theirs = [...byWriter].find(([key]) => key !== writerKey)?.[1]
    if (mine) usedRounds.set(mine, round)
    const myCard = hand.find((c) => c.id === mine)
    const theirCard = theirs ? opponentCards.get(theirs) : undefined
    const myPoints = myCard?.points ?? 0
    const theirPoints = theirCard?.points ?? 0
    if (myPoints > theirPoints) myScore++
    else if (theirPoints > myPoints) opponentScore++
    results.push({
      round,
      mine: myCard,
      theirs: theirCard,
      outcome: myPoints > theirPoints ? 'win' : theirPoints > myPoints ? 'loss' : 'draw'
    })
    round++
  }

  const current = picks.get(round)
  const opponentPicked = !!current && [...current.keys()].some((key) => key !== writerKey)

  return {
    name: meta?.name ?? 'Untitled game',
    opponent: isHost ? guest?.name : meta?.host,
    hand,
    round,
    myScore,
    opponentScore,
    results,
    usedRounds,
    myPickId: current?.get(writerKey) ?? null,
    opponentPicked,
    locked: opponentPicked && current?.has(writerKey) === true,
    pickKey: pickKey(round, writerKey)
  }
}
