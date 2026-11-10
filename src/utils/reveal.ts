import type { RoundResult } from '@/utils/play'

// The small caps line above the headline
export function getKicker(result: RoundResult, opponentName: string) {
  if (result.tampered) return 'SEAL MISMATCH · NO POINT'
  if (result.outcome === 'win') return 'YOU TAKE THE ROUND'
  if (result.outcome === 'loss') return `${opponentName.toUpperCase()} TAKES THE ROUND`
  return 'TIE · NO POINT'
}

export function getHeadline(
  outcome: RoundResult['outcome'],
  myPoints: number,
  theirPoints: number
) {
  if (outcome === 'win') return `${myPoints} beats ${theirPoints}`
  if (outcome === 'loss') return `${theirPoints} beats ${myPoints}`
  return `${myPoints} ties ${theirPoints}`
}

export function scoreUpTo(results: RoundResult[], round: number) {
  const upTo = results.slice(0, round)
  return {
    mine: upTo.filter(({ outcome }) => outcome === 'win').length,
    theirs: upTo.filter(({ outcome }) => outcome === 'loss').length
  }
}
