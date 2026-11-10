import { useRef } from 'react'
import type { ReactNode } from 'react'
import { ActivityIndicator, Text, View } from 'react-native'
import type { StyleProp, ViewStyle } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { SkeletonGroup } from './Skeleton'

// Shows the skeleton until the data is in, then the content all at once with a short fade, so
// screens don't fill in piece by piece. Content that was never loading shows without the fade
export function LoadingBoundary({
  loading,
  skeleton,
  message,
  style,
  children
}: {
  loading: boolean
  skeleton: ReactNode
  message?: string
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}) {
  const wasLoading = useRef(loading)
  if (loading) wasLoading.current = true

  if (loading) {
    return (
      <SkeletonGroup>
        <View
          accessibilityLabel={message ?? 'Loading'}
          accessibilityState={{ busy: true }}
          style={[styles.container, style]}
        >
          {skeleton}
          {message && <LoadingMessage message={message} />}
        </View>
      </SkeletonGroup>
    )
  }
  if (!wasLoading.current) return children
  return (
    <Animated.View entering={FadeIn.duration(200)} style={style}>
      {children}
    </Animated.View>
  )
}

// A small spinner and a line saying what is being waited for
export function LoadingMessage({ message }: { message: string }) {
  const { theme } = useUnistyles()
  return (
    <View style={styles.message}>
      <ActivityIndicator color={theme.colors.textMuted} size='small' />
      <Text style={styles.messageText}>{message}</Text>
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  container: {
    gap: theme.spacing.xs
  },
  message: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.md
  },
  messageText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  }
}))
