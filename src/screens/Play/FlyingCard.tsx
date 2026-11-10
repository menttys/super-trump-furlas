import type { StyleProp, ViewStyle } from 'react-native'
import Animated from 'react-native-reanimated'
import type { AnimatedStyle } from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'

import type { Flight } from '@/hooks/useCardFlight'

import { HandCardLabel } from './Hand'

type Props = {
  flight: Flight
  style: StyleProp<AnimatedStyle<ViewStyle>>
  value: number
}

// The picked card's label on its way from the hand into the big card
export function FlyingCard({ flight, style, value }: Props) {
  const { from } = flight
  return (
    <Animated.View
      pointerEvents='none'
      style={[
        styles.flying,
        { left: from.x, top: from.y, width: from.width, height: from.height },
        style
      ]}
    >
      <HandCardLabel name={flight.name} value={value} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  flying: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 6
  }
})
