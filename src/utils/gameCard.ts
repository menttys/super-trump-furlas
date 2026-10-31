import type { Game, GameResult } from '@/components/GameCard'
import { DECK_SIZE } from '@/hooks/useGames'
import type { Entry, WorkerGame } from '@/hooks/useWorker'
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
  const { myScore, opponentScore, results } = toPlayState(worker)
  const score = `${myScore}-${opponentScore}`
  const finished = results.length >= DECK_SIZE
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
      result
    }
  }

  
  const name = meta.name ?? 'Untitled game'
  const when = meta.createdAt ? formatPlayed(meta.createdAt) : 'In a far far away time'
  const badge: Game['badge'] = worker.writable ? 'none' : 'viewer'
  if (meta.hostWriterKey !== writerKey) {
    return { id, name, opponent: meta.host, detail: when, score, badge, result }
  }

  const guest = parse<{ name: string }>(entries.find(({ key }) => key.startsWith(PLAYER_PREFIX)))
  return guest
    ? { id, name, opponent: guest.name, detail: when, score, badge, result }
    : { id, name, detail: 'Waiting for a friend', score, badge, result }
}
