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

function getResult(finished: boolean, myScore: number, opponentScore: number): GameResult {
  if (!finished) return 'none'
  if (myScore > opponentScore) return 'won'
  if (myScore < opponentScore) return 'lost'
  return 'draw'
}

function getBadge(writable: boolean, finished: boolean, myMove: boolean): Game['badge'] {
  if (!writable) return 'viewer'
  if (finished || !myMove) return 'none'
  return 'yourTurn'
}

function getDetail(state: {
  finished: boolean
  when: string
  opponent: string | undefined
  building: boolean
  deckCount: number
  round: number
  playedByThem: string
}): string {
  if (state.finished) return state.when
  if (!state.opponent) return 'Waiting for a friend'
  if (state.building) return `Building deck · ${state.deckCount} of ${DECK_SIZE}`
  return `Round ${state.round}${state.playedByThem}`
}

export function toGameCard(worker: WorkerGame): Game {
  const { id, writerKey, entries } = worker
  const play = toPlayState(worker)
  const { myScore, opponentScore, results } = play
  const score = `${myScore}-${opponentScore}`
  const finished = results.length >= HALF_DECK
  const result = getResult(finished, myScore, opponentScore)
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
      result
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
  const badge = getBadge(worker.writable, finished, myMove)
  const playedByThem =
    play.leader === 'opponent' && play.stat && opponent
      ? ` · ${opponent} played ${play.stat.name}`
      : ''
  const detail = getDetail({
    finished,
    when,
    opponent,
    building,
    deckCount,
    round: play.round,
    playedByThem
  })

  return { id, name, opponent, detail, score, badge, result }
}
