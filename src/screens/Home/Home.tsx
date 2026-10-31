import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { Platform, Pressable, Text, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { useWorker } from '@/hooks/useWorker'

import { version } from '../../../package.json'

export function Home() {
  const { theme } = useUnistyles()
  const { update, send } = useWorker()
  const { status } = update
  const applying = status === 'applying' || status === 'applied'

  const title =
    status === 'updating'
      ? 'UPDATING...'
      : status === 'updated' || applying
        ? 'Update ready!'
        : status === 'incompatible'
          ? `Update available on the ${Platform.OS === 'ios' ? 'App Store' : 'Play Store'}`
          : status === 'failed'
            ? update.message || 'Update failed'
            : `v${version}`

  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={styles.container}
    >
      <View style={styles.content}>
        <Text style={styles.title}>{title}</Text>
        {(status === 'updated' || applying) && (
          <Pressable
            disabled={applying}
            onPress={() => send({ type: 'applyUpdate' })}
            style={({ pressed }) => styles.updateButton(pressed || applying)}
          >
            <Text style={styles.updateButtonText}>{applying ? 'Updating...' : 'Apply update'}</Text>
          </Pressable>
        )}
      </View>
      <StatusBar style='light' />
    </LinearGradient>
  )
}

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  content: {
    alignItems: 'center'
  },
  title: {
    color: theme.colors.onPrimary,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.bold,
    textAlign: 'center',
    textShadowColor: theme.colors.textShadow,
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4
  },
  updateButton: (active: boolean) => ({
    marginTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderWidth: theme.borderWidths.md,
    borderColor: theme.colors.onPrimary,
    borderRadius: theme.radii.md,
    backgroundColor: active ? theme.colors.primaryActive : theme.colors.primary
  }),
  updateButtonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.fontSizes.md
  }
}))
