import { useEffect } from 'react'
import { Text } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'

import { useWorker } from '@/hooks/useWorker'

const VISIBLE_MS = 2500

export function Toast() {
  const toast = useWorker((state) => state.toast)
  const dismissToast = useWorker((state) => state.dismissToast)
  const opacity = useSharedValue(0)
  const id = toast?.id
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }))

  useEffect(() => {
    if (id === undefined) return
    opacity.value = 0
    opacity.value = withTiming(1, { duration: 180 })
    const timer = setTimeout(() => dismissToast(id), VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [id, opacity, dismissToast])

  if (!toast) return null

  return (
    <Animated.View
      accessibilityLiveRegion='polite'
      accessibilityRole='alert'
      pointerEvents='none'
      style={[styles.toast(toast.kind === 'error'), fade]}
    >
      <Text style={styles.text}>{toast.message}</Text>
    </Animated.View>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  toast: (isError: boolean) => ({
    position: 'absolute',
    top: rt.insets.top + theme.spacing.xs,
    alignSelf: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderColor: isError ? theme.colors.lossBorder : theme.colors.winBorder,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.overlayStart
  }),
  text: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  }
}))
