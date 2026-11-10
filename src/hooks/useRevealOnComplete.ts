import type { NavigationProp } from '@react-navigation/native'
import { useLayoutEffect, useRef, useState } from 'react'

import { GamesRoutes } from '@/navigation/routes'
import type { GamesStackParamList } from '@/navigation/types/navigation'

// Open the reveal when a round completes while the screen is open. Rounds already
// finished when the game was opened were revealed before, so they are skipped.
// Returns true while a result nobody has seen yet is waiting for the reveal to open.
export function useRevealOnComplete(
  completed: number | undefined,
  gameId: string,
  navigation: NavigationProp<GamesStackParamList>
) {
  const revealed = useRef<number | null>(null)
  const [, setRevealedTick] = useState(0)
  // A layout effect navigates before the next round is painted, so it never flashes up first
  useLayoutEffect(() => {
    if (completed === undefined) return
    const seen = revealed.current
    revealed.current = completed
    if (seen === null || completed <= seen) return
    navigation.navigate(GamesRoutes.REVEAL, { gameId, round: completed })
    setRevealedTick((tick) => tick + 1)
  }, [completed, navigation, gameId])

  return completed !== undefined && revealed.current !== null && completed > revealed.current
}
