import { useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { CompositeNavigationProp } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { GamePhoto } from '@/components/GamePhoto'
import { CompromisedCard } from '@/components/CompromisedCard'
import { LandingCard } from '@/components/LandingCard'
import { SkeletonGroup } from '@/components/Skeleton'
import { DECK_SIZE } from '@/hooks/useGames'
import { useLeaveGame } from '@/hooks/useLeaveGame'
import { useWorker } from '@/hooks/useWorker'
import { GamesRoutes, NewGameRoutes, RootRoutes, TabRoutes } from '@/navigation/routes'
import { NewGameStackParamList, RootStackParamList } from '@/navigation/types/navigation'
import { primaryButtonBackground } from '@/styles/button'
import { cardKey, HALF_DECK, toDeck } from '@/utils/deck'
import { toPlayState } from '@/utils/play'
import { createRef } from '@/utils/ref'
import { playableStats } from '@/utils/stats'

import { CreateCardsSkeleton } from './CreateCardsSkeleton'

function getStartLabel(complete: boolean, mineDone: boolean, remaining: number) {
  if (complete) return 'Start game'
  if (mineDone) return 'Waiting for your opponent’s cards'
  return `${remaining} more card${remaining === 1 ? '' : 's'} needed to start`
}

export function CreateCards() {
  const { theme } = useUnistyles()
  const navigation =
    useNavigation<
      CompositeNavigationProp<
        StackNavigationProp<NewGameStackParamList, NewGameRoutes.CREATE_CARDS>,
        StackNavigationProp<RootStackParamList>
      >
    >()
  const { params } = useRoute<RouteProp<NewGameStackParamList, NewGameRoutes.CREATE_CARDS>>()
  const { games, results, send, ready } = useWorker()
  const [removals, setRemovals] = useState<Record<string, string>>({})

  const game = games.find(({ id }) => id === params.gameId)
  const deck = game ? toDeck(game.entries) : []
  const play = game ? toPlayState(game) : null
  const gameName = play?.name ?? 'Your game'
  const stats = play?.stats ?? []
  // Each player adds half; the game starts once both halves are in
  const count = deck.filter(({ author }) => author === game?.writerKey).length
  const remaining = HALF_DECK - count
  const complete = deck.length >= DECK_SIZE
  const mineDone = remaining === 0
  const startLabel = useMemo(
    () => getStartLabel(complete, mineDone, remaining),
    [complete, mineDone, remaining]
  )
  // A guest checks the code on the join screen, this only guards a game opened some other way
  const hostCheck =
    game && game.hostKey !== game.writerKey
      ? game.players.find(({ writerKey, confirmed }) => writerKey === game.writerKey && !confirmed)
      : undefined
  const canAdd = !!game?.writable && !mineDone && !hostCheck && !game?.compromised

  const { leave, leaving, leaveError } = useLeaveGame(() =>
    navigation.navigate(RootRoutes.TABS, {
      screen: TabRoutes.HOME,
      params: { screen: GamesRoutes.HOME }
    })
  )

  // The cards already there when the deck first shows don't animate, only those that land later
  const seenCards = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (game) seenCards.current = new Set(deck.map(({ id }) => id))
  })

  const removalOf = (id: string) => {
    const ref = removals[id]
    return ref ? results[ref] : undefined
  }
  // A removed card stays pending until the games push takes it off the deck, which can land after
  // the worker's reply
  const isRemoving = (id: string) => {
    const status = removalOf(id)?.status
    return status === 'pending' || status === 'done'
  }

  // Both players fill the same deck, so only the cards you added can be removed
  const removeCard = (id: string, author: string) => {
    if (!game || author !== game.writerKey || isRemoving(id)) return
    const ref = createRef()
    setRemovals((current) => ({ ...current, [id]: ref }))
    send({ type: 'remove', ref, gameId: game.id, key: cardKey(id) })
  }

  const start = () => {
    if (!complete || hostCheck || game?.compromised) return
    // Clear the invite/cards screens so the next new game starts from the form, not this game
    navigation.reset({ index: 0, routes: [{ name: NewGameRoutes.NEW_GAME_FORM }] })
    navigation.navigate(RootRoutes.TABS, {
      screen: TabRoutes.HOME,
      // initial: false keeps Home under Play, so finishing the game can return to it
      params: { screen: GamesRoutes.PLAY, params: { gameId: params.gameId }, initial: false }
    })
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
      {/* Until every vault has opened the game may simply not be here yet */}
      {!ready && !game ? (
        <View style={styles.content}>
          <SkeletonGroup>
            <CreateCardsSkeleton />
          </SkeletonGroup>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>{gameName}</Text>
          {game?.compromised ? (
            <CompromisedCard
              error={leaveError}
              leaving={leaving}
              onLeave={() => game && leave(game.id)}
            />
          ) : null}
          <Text style={styles.count}>
            <Text style={styles.countStrong}>{count}</Text> of {HALF_DECK} cards
          </Text>
          {stats.length > 0 && (
            <Text style={styles.abbrs}>
              {playableStats(stats)
                .map(({ abbr }) => abbr)
                .join(' · ')}
            </Text>
          )}
          <View style={styles.progress}>
            {Array.from({ length: DECK_SIZE }, (_, i) => (
              <View key={i} style={styles.segment(i < deck.length)} />
            ))}
          </View>

          <View style={styles.grid}>
            {deck.map((card) => (
              <LandingCard
                animate={!!seenCards.current && !seenCards.current.has(card.id)}
                key={card.id}
                style={styles.card}
              >
                <Pressable
                  disabled={isRemoving(card.id)}
                  onLongPress={() => removeCard(card.id, card.author)}
                  style={styles.cardBody(isRemoving(card.id))}
                >
                  <GamePhoto
                    cardId={card.id}
                    gameId={params.gameId}
                    hasPhoto={card.hasPhoto}
                    style={styles.photo}
                  >
                    <View style={styles.points}>
                      <Text style={styles.pointsText}>{card.points}</Text>
                    </View>
                  </GamePhoto>
                  <Text numberOfLines={1} style={styles.cardName}>
                    {isRemoving(card.id) ? 'Removing…' : card.name}
                  </Text>
                  {stats.length > 0 && (
                    <View style={styles.miniStats}>
                      {stats.map(({ id, name }) => (
                        <View key={id} style={styles.miniStat}>
                          <Text style={styles.miniLabel}>{name.slice(0, 3).toUpperCase()}</Text>
                          <Text style={styles.miniValue}>{card.values?.[id] ?? '–'}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </Pressable>
              </LandingCard>
            ))}
            {canAdd && (
              <Pressable
                onPress={() => navigation.navigate(RootRoutes.CARD_FORM, { gameId: params.gameId })}
                style={[styles.card, styles.add]}
              >
                <Text style={styles.addPlus}>+</Text>
                <Text style={styles.addText}>Add card</Text>
              </Pressable>
            )}
          </View>
          {deck.map(({ id, name }) => {
            const removal = removalOf(id)
            return removal?.status === 'error' ? (
              <Text key={id} style={styles.error}>
                Could not remove {name}: {removal.message}
              </Text>
            ) : null
          })}
          {count > 0 && <Text style={styles.hint}>Long-press one of your cards to remove it</Text>}
        </ScrollView>
      )}
      <View style={styles.footer}>
        <Pressable
          disabled={!complete}
          onPress={start}
          style={({ pressed }) => styles.button(pressed, complete)}
        >
          <Text style={styles.buttonText(complete)}>{startLabel}</Text>
        </Pressable>
      </View>
    </LinearGradient>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top + theme.spacing.md
  },
  back: {
    alignSelf: 'flex-start',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs
  },
  backText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.md
  },
  content: {
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.md
  },
  footer: {
    padding: theme.spacing.md,
    paddingBottom: theme.sizes.tabBar + theme.spacing.md
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold
  },
  count: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.md
  },
  countStrong: {
    color: theme.colors.text,
    fontWeight: theme.fontWeights.bold
  },
  progress: {
    flexDirection: 'row',
    gap: 4,
    marginBottom: theme.spacing.xs
  },
  segment: (filled: boolean) => ({
    flex: 1,
    height: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: filled ? theme.colors.points : theme.colors.border
  }),
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs
  },
  card: {
    width: '31%',
    flexGrow: 1,
    maxWidth: '32%',
    overflow: 'hidden',
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface
  },
  cardBody: (removing: boolean) => ({
    opacity: removing ? 0.5 : 1
  }),
  photo: {
    height: 96
  },
  points: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.onPoints
  },
  pointsText: {
    color: theme.colors.points,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  },
  cardName: {
    padding: theme.spacing.xs,
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  add: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 130,
    borderStyle: 'dashed',
    borderColor: theme.colors.borderStrong
  },
  addPlus: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.xl
  },
  addText: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  abbrs: {
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.mono,
    fontSize: theme.fontSizes.xs
  },
  miniStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
    paddingHorizontal: 4,
    paddingBottom: 4
  },
  miniStat: {
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: theme.colors.surface
  },
  miniLabel: {
    color: theme.colors.textMuted,
    fontSize: 8,
    fontWeight: theme.fontWeights.bold
  },
  miniValue: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold
  },
  error: {
    color: theme.colors.loss,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  hint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    textAlign: 'center'
  },
  button: (pressed: boolean, enabled: boolean) => ({
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderRadius: theme.radii.lg,
    backgroundColor: primaryButtonBackground(enabled, pressed)
  }),
  buttonText: (enabled: boolean) => ({
    color: enabled ? theme.colors.onPrimary : theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  })
}))
