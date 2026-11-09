import type { ReactNode } from 'react'
import { useEffect } from 'react'
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'
import type { StyleProp, ViewStyle } from 'react-native'

// Only the first render decides, a card that has landed stays put when the deck re-renders
export function LandingCard({
  animate,
  style,
  children
}: {
  animate: boolean
  style?: StyleProp<ViewStyle>
  children: ReactNode
}) {
  const progress = useSharedValue(animate ? 0 : 1)

  useEffect(() => {
    progress.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.back(1.4)) })
  }, [progress])

  const landing = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1], Extrapolation.CLAMP),
    transform: [
      { scale: interpolate(progress.value, [0, 1], [0.85, 1]) },
      { translateY: interpolate(progress.value, [0, 1], [12, 0]) }
    ]
  }))

  return <Animated.View style={[style, landing]}>{children}</Animated.View>
}
