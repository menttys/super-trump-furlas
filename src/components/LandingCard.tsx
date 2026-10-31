import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { Animated, Easing } from 'react-native'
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
  const progress = useRef(new Animated.Value(animate ? 0 : 1)).current

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.back(1.4)),
      useNativeDriver: true
    }).start()
  }, [progress])

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0, 1],
            extrapolate: 'clamp'
          }),
          transform: [
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }
          ]
        }
      ]}
    >
      {children}
    </Animated.View>
  )
}
