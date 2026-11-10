import type { Entry, HandCard, WorkerGame } from '@/hooks/useWorker'
import { DECK_SIZE } from '@/hooks/useGames'
import { dealHand, toDeck } from '@/utils/deck'
import type { DeckCard } from '@/utils/deck'
import { compare, leaderFor, OVERALL_ID, parseStats, playableStats } from '@/utils/stats'
import { sealOf } from '@/utils/seal'
import type { PlayableStat, StatDef } from '@/utils/stats'

const GAME_KEY = 'game'
const PLAYER_PREFIX = 'player:'
const HAND_PREFIX = 'hand:'
const PICK_PREFIX = 'pick:'
const LEAD_PREFIX = 'lead:'
const REVEAL_PREFIX = 'reveal:'

// What this device kept from sealing its own pick: the card and salt, until the reveal is written
export type Secrets = Map<string, { cardId: string; salt: string }>
export const secretKey = (gameId: string, round: number) => `${gameId}:${round}`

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
  // A revealed card that doesn't match its seal: the round scores nothing
  tampered?: 'me' | 'opponent'
}

// The number a card is compared on for a stat. Cards from games without stats only have `points`
export function valueOf(
  card: Pick<HandCard, 'points' | 'values' | 'overall'> | undefined,
  statId: string | undefined
): number {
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
  // My own name in this game
  me?: string
  hand: HandCard[]
  round: number
  myScore: number
  opponentScore: number
  // One result per completed round, in play order
  results: RoundResult[]
  // Card id -> the round it was played in
  usedRounds: Map<string, number>
  myPickId: string | null
  // I sealed a pick this round, even if this device no longer knows which card it was
  myPicked: boolean
  // Both are Ready and my card and salt still have to be published
  revealDue: boolean
  revealKey: string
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

// The deck is dealt once both players have added their half; until then a hand saved in the
// vault (a game sealed before decks existed) is used
function getHand(deck: DeckCard[], id: string, isHost: boolean, handEntry: Entry | undefined) {
  if (deck.length >= DECK_SIZE) return dealHand(deck, id, isHost)
  if (deck.length) return deck
  return (parse<{ cards: HandCard[] }>(handEntry)?.cards ?? []).filter(
    (card) => card && typeof card.id === 'string' && typeof card.points === 'number'
  )
}

function toPick(value: Partial<{ cardId: string; seal: string }> | null) {
  if (typeof value?.seal === 'string') return { seal: value.seal }
  if (typeof value?.cardId === 'string') return { cardId: value.cardId }
  return null
}

function getTampered(mine: string, theirs: string): 'me' | 'opponent' | undefined {
  if (mine === 'tampered') return 'me'
  if (theirs === 'tampered') return 'opponent'
  return undefined
}

export const revealKey = (round: number, writerKey: string) =>
  `${REVEAL_PREFIX}${round}:${writerKey}`

export const leadKey = (round: number) => `${LEAD_PREFIX}${round}`

export const pickKey = (round: number, writerKey: string) => `${PICK_PREFIX}${round}:${writerKey}`

export function toPlayState(
  { id, writerKey, entries }: WorkerGame,
  secrets: Secrets = new Map()
): PlayState {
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
  const hand = getHand(deck, id, isHost, handEntry)

  // picks[round][writer] is a seal, or a plain card id in games sealed before seals existed
  const picks = new Map<number, Map<string, { cardId?: string; seal?: string }>>()
  const reveals = new Map<number, Map<string, { cardId: string; salt: string }>>()
  for (const entry of entries) {
    const isPick = entry.key.startsWith(PICK_PREFIX)
    if (!isPick && !entry.key.startsWith(REVEAL_PREFIX)) continue
    const [round, key] = entry.key.slice((isPick ? PICK_PREFIX : REVEAL_PREFIX).length).split(':')
    if (!key || !Number.isInteger(Number(round))) continue
    if (isPick) {
      const value = parse<{ cardId: string; seal: string }>(entry)
      const pick = toPick(value)
      if (!pick) continue
      const byWriter = picks.get(Number(round)) ?? new Map()
      byWriter.set(key, pick)
      picks.set(Number(round), byWriter)
    } else {
      const value = parse<{ cardId: string; salt: string }>(entry)
      if (typeof value?.cardId !== 'string' || typeof value.salt !== 'string') continue
      const byWriter = reveals.get(Number(round)) ?? new Map()
      byWriter.set(key, { cardId: value.cardId, salt: value.salt })
      reveals.set(Number(round), byWriter)
    }
  }

  // null while the card is still hidden, 'tampered' when the reveal doesn't match the seal
  const resolve = (round: number, writer: string): string | 'tampered' | null => {
    const pick = picks.get(round)?.get(writer)
    if (!pick) return null
    if (pick.cardId) return pick.cardId
    const reveal = reveals.get(round)?.get(writer)
    if (!reveal) return null
    return sealOf(reveal.cardId, reveal.salt) === pick.seal ? reveal.cardId : 'tampered'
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
  for (;;) {
    // A viewer has no pick of their own, so the first player stands in for "me"
    const keys = [...(picks.get(round)?.keys() ?? [])]
    if (keys.length !== 2) break
    const mineKey = keys.includes(writerKey) ? writerKey : keys[0]
    const other = keys.find((key) => key !== mineKey)!
    const mine = resolve(round, mineKey)
    const theirs = resolve(round, other)
    if (mine === null || theirs === null) break
    if (mine !== 'tampered') usedRounds.set(mine, round)
    const myCard = hand.find((c) => c.id === mine)
    const theirCard = theirs !== 'tampered' ? opponentCards.get(theirs) : undefined
    const tampered = getTampered(mine, theirs)
    // A stat that isn't in the config (a bad record) falls back to Overall
    const stat = stats.length
      ? (playable.find(({ id }) => id === leads.get(round)) ?? playable[playable.length - 1])
      : undefined
    const myValue = valueOf(myCard, stat?.id)
    const theirValue = valueOf(theirCard, stat?.id)
    const verdict = tampered ? 0 : compare(myValue, theirValue, stat?.lowerWins ?? false)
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
      theirValue,
      tampered
    })
    round++
  }

  const current = picks.get(round)
  const opponentPicked = !!current && [...current.keys()].some((key) => key !== writerKey)
  const myPicked = current?.has(writerKey) === true
  const mineNow = current?.get(writerKey)
  const secret = secrets.get(secretKey(id, round))
  const myPickId = mineNow?.cardId ?? (myPicked ? (secret?.cardId ?? null) : null)

  return {
    name: meta?.name ?? 'Untitled game',
    stats,
    leader: leaderOf(round),
    statId: stats.length ? (leads.get(round) ?? null) : null,
    stat: stats.length ? (playable.find(({ id }) => id === leads.get(round)) ?? null) : null,
    opponent: isHost ? guest?.name : meta?.host,
    me: isHost ? meta?.host : guest?.name,
    hand,
    round,
    myScore,
    opponentScore,
    results,
    usedRounds,
    myPickId,
    myPicked,
    revealDue: opponentPicked && myPicked && !!mineNow?.seal && !reveals.get(round)?.has(writerKey),
    revealKey: revealKey(round, writerKey),
    opponentPicked,
    locked: opponentPicked && myPicked,
    pickKey: pickKey(round, writerKey),
    leadKey: leadKey(round)
  }
}
