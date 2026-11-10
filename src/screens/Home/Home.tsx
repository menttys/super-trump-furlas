import type { ReactNode } from 'react'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useIsFocused, useNavigation } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { useEffect, useMemo, useRef } from 'react'
import { Alert, Image, Platform, Pressable, SectionList, Text, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable'
import Animated, { FadeIn, useAnimatedStyle } from 'react-native-reanimated'
import type { SharedValue } from 'react-native-reanimated'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { GameCard } from '@/components/GameCard'
import { LoadingBoundary, LoadingMessage, SkeletonGroup } from '@/components/Skeleton'
import { useWorker } from '@/hooks/useWorker'
import type { UpdateStatus } from '@/hooks/useWorker'
import { GamesRoutes, RootRoutes } from '@/navigation/routes'
import { GamesStackParamList, RootStackParamList } from '@/navigation/types/navigation'
import { toGameCard } from '@/utils/gameCard'
import { toPlayState } from '@/utils/play'
import { createRef } from '@/utils/ref'

import { version } from '../../../package.json'
import { SectionsSkeleton, StatsSkeleton } from './HomeSkeleton'

const DELETE_SLOT = 64

function getUpdateMessage(status: UpdateStatus, applying: boolean, message?: string) {
  if (status === 'updating') return 'Updating...'
  if (status === 'updated' || applying) return 'Update ready!'
  if (status === 'incompatible') {
    return `Update available on the ${Platform.OS === 'ios' ? 'App Store' : 'Play Store'}`
  }
  if (status === 'failed') return message || 'Update failed'
  return null
}

export function Home() {
  const { theme } = useUnistyles()
  const { update, send, games, ready } = useWorker()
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

  // Deleting removes the game row and its whole vault (history included) for good
  const confirmDelete = (gameId: string) =>
    Alert.alert('Delete game?', 'The game and its history will be deleted for good.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => send({ type: 'leaveGame', ref: createRef(), gameId })
      }
    ])

  // A game that finishes while Home is showing opens its results
  const focused = useIsFocused()
  const inProgressIds = useRef<Set<string>>(new Set())
  useEffect(() => {
    if (!ready) return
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
  }, [games, ready, focused, navigation])

  // Games still being played come first, finished ones after
  const sections = useMemo(() => {
    const cards = orderedGames.map((game) => ({ game, card: toGameCard(game) }))
    return [
      { title: 'IN PROGRESS', data: cards.filter(({ card }) => card.result === 'none') },
      { title: 'FINISHED', data: cards.filter(({ card }) => card.result !== 'none') }
    ].filter(({ data }) => data.length > 0)
  }, [orderedGames])

  const updateMessage = useMemo(
    () => getUpdateMessage(status, applying, update.message),
    [status, applying, update.message]
  )

  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={styles.container}
    >
      <GestureHandlerRootView style={styles.container}>
        <SectionList
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps='handled'
          keyExtractor={({ game }) => game.id}
          ListHeaderComponent={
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

              <LoadingBoundary loading={!ready} skeleton={<StatsSkeleton />}>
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
              </LoadingBoundary>
            </View>
          }
          ListEmptyComponent={
            ready ? (
              <Text style={styles.empty}>No games yet. Start one from New game.</Text>
            ) : (
              <SkeletonGroup>
                <SectionsSkeleton />
              </SkeletonGroup>
            )
          }
          ListFooterComponent={
            ready ? (
              <Text style={styles.version}>v{version}</Text>
            ) : (
              <LoadingMessage message='Opening your games on this phone…' />
            )
          }
          // While loading the message sits at the bottom of the screen, under the skeleton
          ListFooterComponentStyle={!ready && styles.loadingFooter}
          renderItem={({ item: { game, card } }) => (
            <Swipeable
              overshootRight={false}
              renderRightActions={(progress) => (
                // Swipeable draws this under the row, pinned to the right edge, fading with the swipe so it never pokes out past the row
                <DeleteSlot progress={progress}>
                  <Pressable
                    accessibilityLabel='Delete game'
                    onPress={() => confirmDelete(game.id)}
                    style={({ pressed }) => styles.deleteButton(pressed)}
                  >
                    <Image
                      source={require('../../../assets/png/icons/bin.png')}
                      style={[styles.deleteIcon, { tintColor: theme.colors.onPrimary }]}
                    />
                  </Pressable>
                </DeleteSlot>
              )}
            >
              {/* The row spans the full width so the delete slot opens at the screen edge; the card keeps its gutter */}
              <Animated.View entering={FadeIn.duration(200)} style={styles.row}>
                <GameCard
                  game={card}
                  onPress={() =>
                    card.result === 'none'
                      ? navigation.navigate(GamesRoutes.PLAY, { gameId: game.id })
                      : navigation.navigate(GamesRoutes.GAME_OVER, { gameId: game.id })
                  }
                />
              </Animated.View>
            </Swipeable>
          )}
          renderSectionHeader={({ section }) => (
            <Text style={styles.sectionTitle}>{section.title}</Text>
          )}
          // Every game lands at once when the worker is ready, rather than one row per vault opened
          sections={ready ? sections : []}
          stickySectionHeadersEnabled={false}
        />
      </GestureHandlerRootView>
      <StatusBar style='light' />
    </LinearGradient>
  )
}

function DeleteSlot({
  progress,
  children
}: {
  progress: SharedValue<number>
  children: ReactNode
}) {
  const style = useAnimatedStyle(() => ({ opacity: progress.value }))
  return <Animated.View style={[styles.deleteSlot, style]}>{children}</Animated.View>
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
    letterSpacing: 1,
    paddingTop: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md
  },
  row: {
    paddingHorizontal: theme.spacing.md
  },
  deleteSlot: {
    width: DELETE_SLOT,
    alignItems: 'center',
    justifyContent: 'center'
  },
  deleteButton: (pressed: boolean) => ({
    width: theme.sizes.touchTarget,
    height: theme.sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.loss,
    opacity: pressed ? 0.8 : 1
  }),
  deleteIcon: {
    width: 24,
    height: 24
  },
  list: {
    flexGrow: 1,
    gap: theme.spacing.xs,
    paddingBottom: theme.spacing.md
  },
  empty: {
    paddingHorizontal: theme.spacing.md,
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
    textAlign: 'center'
  },
  loadingFooter: {
    marginTop: 'auto'
  },
  version: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    textAlign: 'center'
  }
}))
