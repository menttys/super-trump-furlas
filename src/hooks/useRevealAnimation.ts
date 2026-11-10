import { useEffect } from 'react'
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming
} from 'react-native-reanimated'

const START_DELAY_MS = 350
const FLIP_MS = 700
const VERDICT_MS = 350

// Both cards flip over, then the verdict fades in
export function useRevealAnimation() {
  const flip = useSharedValue(0)
  const verdict = useSharedValue(0)
  useEffect(() => {
    flip.value = withDelay(
      START_DELAY_MS,
      withTiming(1, { duration: FLIP_MS, easing: Easing.inOut(Easing.cubic) })
    )
    verdict.value = withDelay(START_DELAY_MS + FLIP_MS, withTiming(1, { duration: VERDICT_MS }))
  }, [flip, verdict])
  const verdictStyle = useAnimatedStyle(() => ({ opacity: verdict.value }))
  return { flip, verdict, verdictStyle }
}
