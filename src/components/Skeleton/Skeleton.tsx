import { createContext, useContext, useEffect } from 'react'
import type { ReactNode } from 'react'
import type { DimensionValue, StyleProp, ViewStyle } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming
} from 'react-native-reanimated'
import type { SharedValue } from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'

const PulseContext = createContext<SharedValue<number> | null>(null)

// One pulse per group, so every block of a skeleton breathes together instead of drifting apart
export function SkeletonGroup({ children }: { children: ReactNode }) {
  const pulse = useSharedValue(1)

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(0.5, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    )
    return () => cancelAnimation(pulse)
  }, [pulse])

  return <PulseContext.Provider value={pulse}>{children}</PulseContext.Provider>
}

type SkeletonProps = {
  width?: DimensionValue
  height: DimensionValue
  radius?: number
  style?: StyleProp<ViewStyle>
}

export function Skeleton(props: SkeletonProps) {
  const pulse = useContext(PulseContext)
  // A lone block outside a group still pulses, with a pulse of its own
  if (!pulse) {
    return (
      <SkeletonGroup>
        <Skeleton {...props} />
      </SkeletonGroup>
    )
  }
  return <SkeletonBlock {...props} pulse={pulse} />
}

function SkeletonBlock({
  width = '100%',
  height,
  radius,
  style,
  pulse
}: SkeletonProps & { pulse: SharedValue<number> }) {
  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }))
  return <Animated.View style={[styles.block(width, height, radius), style, animated]} />
}

const styles = StyleSheet.create((theme) => ({
  block: (width: DimensionValue, height: DimensionValue, radius?: number) => ({
    width,
    height,
    borderRadius: radius ?? theme.radii.sm,
    backgroundColor: theme.colors.skeleton
  })
}))
