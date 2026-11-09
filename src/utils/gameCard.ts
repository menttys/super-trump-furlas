import type { Game, GameResult } from '@/components/GameCard'
import type { Entry, WorkerGame } from '@/hooks/useWorker'
import { DECK_SIZE } from '@/hooks/useGames'
import { HALF_DECK, toDeck } from '@/utils/deck'
import { toPlayState } from '@/utils/play'
import { formatPlayed } from '@/utils/formatPlayed'

const GAME_KEY = 'game'
const PLAYER_PREFIX = 'player:'

// Vault records come from another device, so a bad one must not crash the list
function parse<T>(entry: Entry | undefined): Partial<T> | null {
  if (!entry) return null
  try {
    return JSON.parse(entry.value)
  } catch {
    return null
  }
}

export function toGameCard(worker: WorkerGame): Game {
  const { id, writerKey, entries } = worker
  const play = toPlayState(worker)
  const { myScore, opponentScore, results } = play
  const score = `${myScore}-${opponentScore}`
  const finished = results.length >= HALF_DECK
  const result: GameResult = !finished
    ? 'none'
    : myScore > opponentScore
      ? 'won'
      : myScore < opponentScore
        ? 'lost'
        : 'draw'
  const meta = parse<{ name: string; host: string; hostWriterKey: string; createdAt: number }>(
    entries.find(({ key }) => key === GAME_KEY)
  )

  // A guest's copy of the vault can be open before the host's record has replicated
  if (!meta) {
    return {
      id,
      name: 'Joining game…',
      detail: 'Waiting for the host',
      score,
      badge: 'none',
      result,
      rounds: []
    }
  }

  const name = meta.name ?? 'Untitled game'
  const when = meta.createdAt ? formatPlayed(meta.createdAt) : 'In a far far away time'
  const guest = parse<{ name: string }>(entries.find(({ key }) => key.startsWith(PLAYER_PREFIX)))
  const opponent = meta.hostWriterKey !== writerKey ? meta.host : guest?.name

  // Where an unfinished game stands, and whether the next move is mine
  const deckCount = toDeck(entries).length
  const building = deckCount < DECK_SIZE
  const myMove =
    !building &&
    !play.myPicked &&
    (play.leader === 'me' || play.leader === null || play.opponentPicked)
  const badge: Game['badge'] = !worker.writable
    ? 'viewer'
    : finished || !myMove
      ? 'none'
      : 'yourTurn'
  const playedByThem =
    play.leader === 'opponent' && play.stat && opponent
      ? ` · ${opponent} played ${play.stat.name}`
      : ''
  const detail = finished
    ? when
    : !opponent
      ? 'Waiting for a friend'
      : building
        ? `Building deck · ${deckCount} of ${DECK_SIZE}`
        : `Round ${play.round}${playedByThem}`
  const strip = Array.from({ length: HALF_DECK }, (_, i) => results[i]?.outcome ?? 'none')

  return { id, name, opponent, detail, score, badge, result, rounds: strip, initial: opponent?.[0] }
}
