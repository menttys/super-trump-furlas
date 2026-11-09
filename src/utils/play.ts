import type { Entry, HandCard, WorkerGame } from '@/hooks/useWorker'
import { DECK_SIZE } from '@/hooks/useGames'
import { dealHand, toDeck } from '@/utils/deck'
import { compare, leaderFor, OVERALL_ID, parseStats, playableStats } from '@/utils/stats'
import type { PlayableStat, StatDef } from '@/utils/stats'

const GAME_KEY = 'game'
const PLAYER_PREFIX = 'player:'
const HAND_PREFIX = 'hand:'
const PICK_PREFIX = 'pick:'
const LEAD_PREFIX = 'lead:'

export type RoundResult = {
  round: number
  mine?: HandCard
  theirs?: HandCard
  outcome: 'win' | 'loss' | 'draw'
  // The stat the round was played on and who chose it; absent in games without custom stats
  stat?: PlayableStat
  leader?: 'me' | 'opponent'
  myValue: number
  theirValue: number
}

// The number a card is compared on for a stat. Cards from games without stats only have `points`
export function valueOf(card: HandCard | undefined, statId: string | undefined): number {
  if (!card) return 0
  if (!statId || statId === OVERALL_ID) return card.overall ?? card.points
  return card.values?.[statId] ?? 0
}

export type PlayState = {
  name: string
  // The custom stats the host chose; empty for games made before stats existed
  stats: StatDef[]
  // Who chooses the stat this round, and the stat once they have; null for games without stats
  leader: 'me' | 'opponent' | null
  statId: string | null
  stat: PlayableStat | null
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
  leadKey: string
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

export const leadKey = (round: number) => `${LEAD_PREFIX}${round}`

export const pickKey = (round: number, writerKey: string) => `${PICK_PREFIX}${round}:${writerKey}`

export function toPlayState({ id, writerKey, entries }: WorkerGame): PlayState {
  const meta = parse<{ name: string; host: string; hostWriterKey: string; stats: unknown }>(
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

  const stats = parseStats(meta?.stats)
  const playable = playableStats(stats)
  const leads = new Map<number, string>()
  for (const entry of entries) {
    if (!entry.key.startsWith(LEAD_PREFIX)) continue
    const statId = parse<{ statId: string }>(entry)?.statId
    const round = Number(entry.key.slice(LEAD_PREFIX.length))
    if (typeof statId === 'string' && Number.isInteger(round)) leads.set(round, statId)
  }
  const leaderOf = (round: number) =>
    stats.length === 0 ? null : (leaderFor(round) === 'host') === isHost ? 'me' : 'opponent'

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
    // A stat that isn't in the config (a bad record) falls back to Overall
    const stat = stats.length
      ? (playable.find(({ id }) => id === leads.get(round)) ?? playable[playable.length - 1])
      : undefined
    const myValue = valueOf(myCard, stat?.id)
    const theirValue = valueOf(theirCard, stat?.id)
    const verdict = compare(myValue, theirValue, stat?.lowerWins ?? false)
    if (verdict === 1) myScore++
    else if (verdict === -1) opponentScore++
    results.push({
      round,
      mine: myCard,
      theirs: theirCard,
      outcome: verdict === 1 ? 'win' : verdict === -1 ? 'loss' : 'draw',
      stat,
      leader: leaderOf(round) ?? undefined,
      myValue,
      theirValue
    })
    round++
  }

  const current = picks.get(round)
  const opponentPicked = !!current && [...current.keys()].some((key) => key !== writerKey)

  return {
    name: meta?.name ?? 'Untitled game',
    stats,
    leader: leaderOf(round),
    statId: stats.length ? (leads.get(round) ?? null) : null,
    stat: stats.length ? (playable.find(({ id }) => id === leads.get(round)) ?? null) : null,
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
    pickKey: pickKey(round, writerKey),
    leadKey: leadKey(round)
  }
}
