import { useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { LinearGradient } from 'expo-linear-gradient'
import * as Clipboard from 'expo-clipboard'
import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { Pressable, Share, Text, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { useWorker } from '@/hooks/useWorker'
import { GamesRoutes, NewGameRoutes, RootRoutes, TabRoutes } from '@/navigation/routes'
import { NewGameStackParamList, RootStackParamList } from '@/navigation/types/navigation'

const shorten = (value: string) =>
  value.length > 16 ? `${value.slice(0, 8)}…${value.slice(-7)}` : value

export function Invite() {
  const { theme } = useUnistyles()
  const { invites, gameIds, error: workerError } = useWorker()
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>()
  const { params } = useRoute<RouteProp<NewGameStackParamList, NewGameRoutes.INVITE>>()
  const [copied, setCopied] = useState(false)

  const link = invites[params.ref]
  const gameId = gameIds[params.ref]
  const error = workerError?.action === 'createGame' ? workerError : null

  const copy = async () => {
    if (!link) return
    await Clipboard.setStringAsync(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const goToGame = () => {
    if (!gameId) return
    navigation.navigate(RootRoutes.TABS, {
      screen: TabRoutes.HOME,
      // initial: false keeps Home under Play, so finishing the game can return to it
      params: { screen: GamesRoutes.PLAY, params: { gameId }, initial: false }
    })
  }

  const share = () => {
    if (link) Share.share({ message: link })
  }

  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={styles.container}
    >
      <StatusBar style='light' />
      <Pressable onPress={() => navigation.goBack()} style={styles.back}>
        <Text style={styles.backText}>‹ Back</Text>
      </Pressable>
      <Text style={styles.title}>Invite a player</Text>
      <Text style={styles.subtitle}>
        {params.playerName}, send this link to a friend to join “{params.gameName}”.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>Invite link</Text>
        <Text selectable style={styles.link}>
          {link ? shorten(link) : error ? 'Could not create invite' : 'Creating invite…'}
        </Text>
        {error && <Text style={styles.error}>{error.message}</Text>}
        <View style={styles.row}>
          <Pressable
            disabled={!link}
            onPress={share}
            style={({ pressed }) => [styles.primary(pressed), !link && styles.disabled]}
          >
            <Text style={styles.primaryText}>Share invite</Text>
          </Pressable>
          <Pressable
            disabled={!link}
            onPress={copy}
            style={[styles.secondary, !link && styles.disabled]}
          >
            <Text style={styles.secondaryText}>{copied ? 'Copied' : 'Copy'}</Text>
          </Pressable>
        </View>
      </View>

      <Pressable
        disabled={!gameId}
        onPress={goToGame}
        style={({ pressed }) => [
          styles.primary(pressed),
          styles.footer,
          !gameId && styles.disabled
        ]}
      >
        <Text style={styles.primaryText}>Go to the game</Text>
      </Pressable>
    </LinearGradient>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    padding: theme.spacing.md,
    paddingTop: rt.insets.top + theme.spacing.md
  },
  back: {
    alignSelf: 'flex-start',
    paddingVertical: theme.spacing.xs
  },
  backText: {
    color: theme.colors.textSecondary,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md
  },
  title: {
    marginTop: theme.spacing.md,
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold
  },
  subtitle: {
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.md,
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md
  },
  card: {
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surface
  },
  cardLabel: {
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm
  },
  link: {
    color: theme.colors.text,
    fontFamily: theme.fonts.mono,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  error: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.sm
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.xs
  },
  primary: (pressed: boolean) => ({
    flex: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderRadius: theme.radii.lg,
    backgroundColor: pressed ? theme.colors.primaryActive : theme.colors.primary
  }),
  primaryText: {
    color: theme.colors.onPrimary,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  secondary: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.lg
  },
  secondaryText: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  footer: {
    flex: 0,
    marginTop: 'auto',
    marginBottom: rt.insets.bottom + theme.sizes.tabBar
  },
  disabled: {
    opacity: 0.5
  }
}))
