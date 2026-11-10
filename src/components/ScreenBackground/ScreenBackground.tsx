import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import type { ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

type Props = {
  children?: ReactNode
  // Most screens run the gradient corner to corner; fallbacks keep it top to bottom
  diagonal?: boolean
  style?: StyleProp<ViewStyle>
}

// The app's gradient backdrop, with the light status bar every screen draws over it
export function ScreenBackground({ children, diagonal = false, style }: Props) {
  const { theme } = useUnistyles()
  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={diagonal ? { x: 1, y: 1 } : undefined}
      start={diagonal ? { x: 0, y: 0 } : undefined}
      style={[styles.container, style]}
    >
      <StatusBar style='light' />
      {children}
    </LinearGradient>
  )
}

const styles = StyleSheet.create(() => ({
  container: {
    flex: 1
  }
}))
