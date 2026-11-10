import type { ReactNode } from 'react'
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated'
import type { SharedValue } from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'

const CARD_RATIO = 0.77

type Props = {
  flip: SharedValue<number>
  verdict?: SharedValue<number>
  rotate: string
  front?: boolean
  dim?: boolean
  children: ReactNode
}

// One side of a card: the back turns away as the front turns in
export function Face({ flip, verdict, rotate, front = false, dim = false, children }: Props) {
  const style = useAnimatedStyle(() => {
    const [from, to] = front ? [180, 360] : [0, 180]
    return {
      opacity: dim && verdict ? interpolate(verdict.value, [0, 1], [1, 0.55]) : 1,
      transform: [
        { perspective: 900 },
        { rotate },
        { rotateY: `${interpolate(flip.value, [0, 1], [from, to])}deg` }
      ]
    }
  })
  return <Animated.View style={[styles.face, style]}>{children}</Animated.View>
}

const styles = StyleSheet.create(() => ({
  face: {
    position: 'absolute',
    height: '100%',
    aspectRatio: CARD_RATIO,
    maxWidth: '100%',
    backfaceVisibility: 'hidden'
  }
}))
