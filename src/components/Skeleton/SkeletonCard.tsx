import type { ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

// The surface box skeleton blocks sit in, drawn like the cards they stand in for
export function SkeletonCard({
  children,
  style
}: {
  children?: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  return <View style={[styles.card, style]}>{children}</View>
}

const styles = StyleSheet.create((theme) => ({
  card: {
    padding: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface
  }
}))
