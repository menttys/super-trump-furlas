import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useIsFocused, useNavigation } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { FlatList, Image, Platform, Pressable, Text, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { GAME_CARD_HEIGHT, GameCard } from '@/components/GameCard'
import { useWorker, type WorkerGame } from '@/hooks/useWorker'
import { GamesRoutes, RootRoutes } from '@/navigation/routes'
import { GamesStackParamList, RootStackParamList } from '@/navigation/types/navigation'
import { toGameCard } from '@/utils/gameCard'
import { toPlayState } from '@/utils/play'

import { version } from '../../../package.json'

export function Home() {
  const { theme } = useUnistyles()
  const { update, send, games, gamesLoaded } = useWorker()
  const { status } = update
  const applying = status === 'applying' || status === 'applied'
  const navigation = useNavigation<StackNavigationProp<GamesStackParamList, GamesRoutes.HOME>>()
  const rootNavigation = useNavigation<StackNavigationProp<RootStackParamList>>()

  // The worker lists games in the order they were created or joined here, so reverse for newest first
  const orderedGames = useMemo(() => [...games].reverse(), [games])

  const stats = useMemo(() => {
    const results = orderedGames.map((game) => toGameCard(game).result).filter((r) => r !== 'none')
    const streakEnd = results.findIndex((r) => r !== 'won')
    return {
      won: results.filter((r) => r === 'won').length,
      lost: results.filter((r) => r === 'lost').length,
      streak: streakEnd === -1 ? results.length : streakEnd
    }
  }, [orderedGames])

  // A game that finishes while Home is showing opens its results
  const focused = useIsFocused()
  const inProgressIds = useRef<Set<string>>(new Set())
  useEffect(() => {
    if (!gamesLoaded) return
    const inProgress = new Set<string>()
    const finished = new Set<string>()
    for (const game of games) {
      const play = toPlayState(game)
      if (play.hand.length === 0) continue
      if (play.results.length >= play.hand.length) finished.add(game.id)
      else inProgress.add(game.id)
    }
    // Only a game seen in progress here can finish: ones that load already finished are not new results
    const previous = inProgressIds.current
    inProgressIds.current = inProgress
    if (!focused) return
    const gameId = [...finished].find((id) => previous.has(id))
    if (gameId) navigation.navigate(GamesRoutes.GAME_OVER, { gameId })
  }, [games, gamesLoaded, focused, navigation])

  const keyExtractor = useCallback(({ id }: WorkerGame) => id, [])

  const getItemLayout = useCallback(
    (_: ArrayLike<WorkerGame> | null | undefined, index: number) => ({
      length: GAME_CARD_HEIGHT,
      offset: (GAME_CARD_HEIGHT + theme.spacing.xs) * index,
      index
    }),
    [theme.spacing.xs]
  )

  const updateMessage =
    status === 'updating'
      ? 'Updating...'
      : status === 'updated' || applying
        ? 'Update ready!'
        : status === 'incompatible'
          ? `Update available on the ${Platform.OS === 'ios' ? 'App Store' : 'Play Store'}`
          : status === 'failed'
            ? update.message || 'Update failed'
            : null

  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={styles.container}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Image
            source={require('../../../assets/png/illustrations/logo.png')}
            style={styles.logo}
          />
          <Text style={styles.title}>Your games</Text>
          <Pressable
            accessibilityLabel='Join with an invite'
            onPress={() => rootNavigation.navigate(RootRoutes.JOIN_GAME)}
            style={({ pressed }) => styles.joinButton(pressed)}
          >
            <Image
              source={require('../../../assets/png/icons/anchor.png')}
              style={[styles.joinIcon, { tintColor: theme.colors.onPrimary }]}
            />
            <Text style={styles.joinButtonText}>Join</Text>
          </Pressable>
        </View>

        {updateMessage && (
          <View style={styles.updateRow}>
            <Text style={styles.updateText}>{updateMessage}</Text>
            {(status === 'updated' || applying) && (
              <Pressable
                disabled={applying}
                onPress={() => send({ type: 'applyUpdate' })}
                style={({ pressed }) => styles.updateButton(pressed || applying)}
              >
                <Text style={styles.updateButtonText}>
                  {applying ? 'Updating...' : 'Apply update'}
                </Text>
              </Pressable>
            )}
          </View>
        )}

        <View style={styles.stats}>
          <View style={styles.stat(theme.colors.winSoft, theme.colors.winBorder)}>
            <Text style={styles.statValue(theme.colors.win)}>{stats.won}</Text>
            <Text style={styles.statLabel}>Won</Text>
          </View>
          <View style={styles.stat(theme.colors.lossSoft, theme.colors.lossBorder)}>
            <Text style={styles.statValue(theme.colors.loss)}>{stats.lost}</Text>
            <Text style={styles.statLabel}>Lost</Text>
          </View>
          <View style={styles.stat(theme.colors.surface, theme.colors.border)}>
            <Text style={styles.statValue(theme.colors.points)}>{stats.streak}</Text>
            <Text style={styles.statLabel}>Win streak</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>GAMES</Text>
      </View>
      <FlatList
        contentContainerStyle={styles.list}
        data={orderedGames}
        keyboardShouldPersistTaps='handled'
        getItemLayout={getItemLayout}
        keyExtractor={keyExtractor}
        ListFooterComponent={<Text style={styles.version}>v{version}</Text>}
        renderItem={({ item }) => {
          const game = toGameCard(item)
          return (
            <GameCard
              game={game}
              onPress={() =>
                game.result === 'none'
                  ? navigation.navigate(GamesRoutes.PLAY, { gameId: item.id })
                  : navigation.navigate(GamesRoutes.GAME_OVER, { gameId: item.id })
              }
            />
          )
        }}
      />
      <StatusBar style='light' />
    </LinearGradient>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1
  },
  header: {
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    paddingTop: rt.insets.top + theme.spacing.xl
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm
  },
  logo: {
    width: 48,
    height: 48,
    resizeMode: 'contain'
  },
  title: {
    flex: 1,
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xl
  },
  joinButton: (pressed: boolean) => ({
    height: theme.sizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: pressed ? theme.colors.primaryActive : theme.colors.primary
  }),
  joinIcon: {
    width: 18,
    height: 18
  },
  joinButtonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  stats: {
    flexDirection: 'row',
    gap: theme.spacing.xs
  },
  stat: (background: string, border: string) => ({
    flex: 1,
    gap: 2,
    padding: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderColor: border,
    borderRadius: theme.radii.lg,
    backgroundColor: background
  }),
  statValue: (color: string) => ({
    color,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold
  }),
  statLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm
  },
  updateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.primarySoft
  },
  updateText: {
    flex: 1,
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm
  },
  updateButton: (active: boolean) => ({
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.sm,
    backgroundColor: active ? theme.colors.primaryActive : theme.colors.primary
  }),
  updateButtonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  sectionTitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold,
    letterSpacing: 1
  },
  list: {
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.md
  },
  version: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    textAlign: 'center'
  }
}))
