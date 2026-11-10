import { LinearGradient } from 'expo-linear-gradient'
import type { ReactNode } from 'react'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

type Props = {
  children?: ReactNode
  // The playing screen runs the gradient corner to corner
  diagonal?: boolean
}

export function PlayBackground({ children, diagonal = false }: Props) {
  const { theme } = useUnistyles()
  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={diagonal ? { x: 1, y: 1 } : undefined}
      start={diagonal ? { x: 0, y: 0 } : undefined}
      style={styles.container}
    >
      {children}
    </LinearGradient>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  }
})
