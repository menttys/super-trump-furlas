import { useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming
} from 'react-native-reanimated'
import type { SharedValue } from 'react-native-reanimated'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { CardPhoto } from '@/components/CardPhoto'
import { GamePhoto } from '@/components/GamePhoto'
import type { HandCard } from '@/hooks/useWorker'
import { SkeletonGroup } from '@/components/Skeleton'
import { useWorker } from '@/hooks/useWorker'
import { GamesRoutes } from '@/navigation/routes'
import { GamesStackParamList } from '@/navigation/types/navigation'
import { toPlayState, valueOf } from '@/utils/play'
import type { RoundResult } from '@/utils/play'
import { leaderFor, playableStats } from '@/utils/stats'

import { RevealSkeleton } from './RevealSkeleton'

const FLIP_MS = 700
const AUTO_STATS_SECONDS = 20

type Side = 'me' | 'them'

function getKicker(result: RoundResult, opponentName: string) {
  if (result.tampered) return 'SEAL MISMATCH · NO POINT'
  if (result.outcome === 'win') return 'YOU TAKE THE ROUND'
  if (result.outcome === 'loss') return `${opponentName.toUpperCase()} TAKES THE ROUND`
  return 'TIE · NO POINT'
}

function getHeadline(outcome: RoundResult['outcome'], myPoints: number, theirPoints: number) {
  if (outcome === 'win') return `${myPoints} beats ${theirPoints}`
  if (outcome === 'loss') return `${theirPoints} beats ${myPoints}`
  return `${myPoints} ties ${theirPoints}`
}

export function Reveal() {
  const { theme } = useUnistyles()
  const navigation = useNavigation<StackNavigationProp<GamesStackParamList>>()
  const { params } = useRoute<RouteProp<GamesStackParamList, GamesRoutes.REVEAL>>()
  const { games, ready } = useWorker()

  const game = games.find(({ id }) => id === params.gameId)
  const play = useMemo(() => (game ? toPlayState(game) : null), [game])
  const result = play?.results[params.round - 1]

  const flip = useSharedValue(0)
  const verdict = useSharedValue(0)
  useEffect(() => {
    flip.value = withDelay(
      350,
      withTiming(1, { duration: FLIP_MS, easing: Easing.inOut(Easing.cubic) })
    )
    verdict.value = withDelay(350 + FLIP_MS, withTiming(1, { duration: 350 }))
  }, [flip, verdict])
  const verdictStyle = useAnimatedStyle(() => ({ opacity: verdict.value }))

  const total = play?.hand.length ?? 0
  const last = total > 0 && params.round >= total
  const [secondsLeft, setSecondsLeft] = useState(AUTO_STATS_SECONDS)

  const toStats = useCallback(
    // Reset so Play is gone from the stack and back from the results can't return to it
    () =>
      navigation.reset({
        index: 1,
        routes: [
          { name: GamesRoutes.HOME },
          { name: GamesRoutes.GAME_OVER, params: { gameId: params.gameId } }
        ]
      }),
    [navigation, params.gameId]
  )

  // After the last round the results open on their own; leaving by hand unmounts this and cancels it
  useEffect(() => {
    if (!last) return
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearInterval(timer)
  }, [last])
  useEffect(() => {
    if (last && secondsLeft <= 0) toStats()
  }, [last, secondsLeft, toStats])

  if (!game || !play || !result) {
    return (
      <LinearGradient
        colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
        style={styles.container}
      >
        {/* The round can't be told missing until every vault has opened */}
        {ready ? (
          <Text style={styles.muted}>Round not found</Text>
        ) : (
          <SkeletonGroup>
            <RevealSkeleton />
          </SkeletonGroup>
        )}
      </LinearGradient>
    )
  }

  const opponentName = play.opponent ?? 'Opponent'
  const myPoints = result.myValue
  const theirPoints = result.theirValue
  const stat = result.stat

  const kicker = getKicker(result, opponentName)
  const headline = getHeadline(result.outcome, myPoints, theirPoints)

  // The score shown is as of this round, even if later rounds have been played
  const upTo = play.results.slice(0, params.round)
  const myScore = upTo.filter(({ outcome }) => outcome === 'win').length
  const theirScore = upTo.filter(({ outcome }) => outcome === 'loss').length

  const next = () => {
    if (last) toStats()
    else navigation.goBack()
  }

  const side2tamper = (side: Side) => (side === 'me' ? 'me' : 'opponent')

  const renderCard = (side: Side, card: HandCard | undefined) => {
    const mine = side === 'me'
    const won = result.outcome === (mine ? 'win' : 'loss')
    const lost = result.outcome === (mine ? 'loss' : 'win')
    const rotate = mine ? '-3deg' : '3deg'
    return (
      <View style={styles.column}>
        <Text style={styles.who(mine)}>{mine ? 'You' : opponentName}</Text>
        <View style={styles.cardSlot}>
          <Face flip={flip} rotate={rotate}>
            <View style={styles.cardBack}>
              <CardPhoto icon={false} style={StyleSheet.absoluteFill} />
              <View style={styles.seal} />
            </View>
          </Face>
          <Face dim={lost} flip={flip} front rotate={rotate} verdict={verdict}>
            <View style={styles.cardFront}>
              {card ? (
                <GamePhoto
                  cardId={card.id}
                  gameId={game.id}
                  hasPhoto={card.hasPhoto}
                  style={styles.photo}
                />
              ) : (
                <CardPhoto style={styles.photo} />
              )}
              <View style={styles.cardFooter}>
                <Text numberOfLines={1} style={styles.cardName}>
                  {card?.name ?? '?'}
                </Text>
                <Text style={styles.overall}>{(stat?.name ?? 'Overall').toUpperCase()}</Text>
                <Text style={styles.cardPoints(won)}>
                  {card ? (mine ? myPoints : theirPoints) : '–'}
                </Text>
                {card && play.stats.length > 0 ? (
                  <View style={styles.grid}>
                    {playableStats(play.stats).map(({ id, abbr }) => (
                      <View key={id} style={styles.gridCell(id === stat?.id, won)}>
                        <Text style={styles.gridAbbr}>{abbr}</Text>
                        <Text style={styles.gridValue}>{valueOf(card, id)}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
              {won ? (
                <Animated.View pointerEvents='none' style={[styles.winnerBorder, verdictStyle]} />
              ) : null}
            </View>
          </Face>
        </View>
        <View style={styles.tagSlot}>
          {won ? (
            <Animated.View style={[styles.winnerTag, verdictStyle]}>
              <Text style={styles.winnerTagText}>Winner</Text>
            </Animated.View>
          ) : result.tampered === side2tamper(side) ? (
            <Text style={styles.tamper}>Seal mismatch · round not scored</Text>
          ) : !mine ? (
            <Text style={styles.sealed}>Seal verified</Text>
          ) : null}
        </View>
      </View>
    )
  }

  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={styles.container}
    >
      <StatusBar style='light' />
      <View style={styles.header}>
        <Text style={styles.round}>
          Round {params.round} <Text style={styles.roundOf}>of {total}</Text>
        </Text>
        <View style={styles.revealed}>
          <View style={styles.dot} />
          <Text style={styles.revealedText}>Revealed on both phones</Text>
        </View>
      </View>

      {stat ? (
        <View style={styles.statPill}>
          <Text style={styles.statPillText}>
            {stat.lowerWins ? '↓' : '↑'} {stat.name} · {stat.lowerWins ? 'lower' : 'higher'} wins
          </Text>
          <Text style={styles.statWho}>
            {result.leader === 'me' ? 'You' : opponentName} chose the stat this round
          </Text>
        </View>
      ) : null}

      <Animated.View style={[styles.verdict, verdictStyle]}>
        <Text style={styles.kicker}>{kicker}</Text>
        <Text style={styles.headline}>{headline}</Text>
      </Animated.View>

      <View style={styles.cards}>
        {renderCard('me', result.mine)}
        {renderCard('them', result.theirs)}
      </View>

      <View style={styles.scoreBox}>
        <Text style={styles.scoreName}>You</Text>
        <Text style={styles.scoreValue}>
          {myScore} – {theirScore}
        </Text>
        <Text style={styles.scoreName}>{opponentName}</Text>
        {play.stats.length > 0 && !last ? (
          <Text style={styles.nextPicker}>
            Next:{' '}
            {(leaderFor(params.round + 1) === 'host') === (game.hostKey === game.writerKey)
              ? 'you pick'
              : `${opponentName} picks`}{' '}
            the stat
          </Text>
        ) : null}
      </View>

      <Pressable onPress={next} style={({ pressed }) => styles.button(pressed)}>
        <Text style={styles.buttonText}>
          {last ? `See results (${Math.max(secondsLeft, 0)}s)` : 'Next round'}
        </Text>
      </Pressable>
    </LinearGradient>
  )
}

const CARD_RATIO = 0.77

// One side of a card: the back turns away as the front turns in
function Face({
  flip,
  verdict,
  rotate,
  front = false,
  dim = false,
  children
}: {
  flip: SharedValue<number>
  verdict?: SharedValue<number>
  rotate: string
  front?: boolean
  dim?: boolean
  children: ReactNode
}) {
  const style = useAnimatedStyle(() => {
    const [from, to] = front ? [180, 360] : [0, 180]
    return {
      opacity: dim && verdict ? interpolate(verdict.value, [0, 1], [1, 0.55]) : 1,
      transform: [
        { perspective: 900 },
        { rotate },
        { rotateY: `${interpolate(flip.value, [0, 1], [from, to])}deg` }
      ]
    }
  })
  return <Animated.View style={[styles.face, style]}>{children}</Animated.View>
}

// Only the stat the round was played on is highlighted, in full when I won it
const gridCellBackground = (
  colors: { surface: string; points: string; drawSoft: string },
  chosen: boolean,
  won: boolean
) => {
  if (!chosen) return colors.surface
  return won ? colors.points : colors.drawSoft
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingTop: rt.insets.top + theme.spacing.md,
    paddingBottom: theme.sizes.tabBar + theme.spacing.md
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
    marginTop: 4
  },
  gridCell: (chosen: boolean, won: boolean) => ({
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 4,
    borderRadius: 4,
    backgroundColor: gridCellBackground(theme.colors, chosen, won)
  }),
  gridAbbr: {
    color: theme.colors.textMuted,
    fontSize: 8,
    fontWeight: theme.fontWeights.bold
  },
  gridValue: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold
  },
  tamper: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    textAlign: 'center'
  },
  nextPicker: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs
  },
  statPill: {
    alignItems: 'center',
    gap: 4
  },
  statPillText: {
    overflow: 'hidden',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.drawBorder,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.drawSoft,
    color: theme.colors.points,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  statWho: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs
  },
  muted: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  round: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  roundOf: {
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeights.regular
  },
  revealed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.syncRevealed
  },
  revealedText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.xs
  },
  verdict: {
    alignItems: 'center',
    gap: 4
  },
  kicker: {
    color: theme.colors.points,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1.5
  },
  headline: {
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.bold
  },
  cards: {
    flex: 1,
    minHeight: 0,
    flexDirection: 'row',
    gap: theme.spacing.sm
  },
  column: {
    flex: 1,
    alignItems: 'center',
    gap: theme.spacing.xs
  },
  who: (mine: boolean) => ({
    color: mine ? theme.colors.text : theme.colors.textSecondary,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  }),
  cardSlot: {
    flex: 1,
    width: '100%',
    minHeight: 0,
    alignItems: 'center',
    justifyContent: 'center'
  },
  // Both faces sit on top of each other; backface hiding shows whichever faces the viewer
  face: {
    position: 'absolute',
    height: '100%',
    aspectRatio: CARD_RATIO,
    maxWidth: '100%',
    backfaceVisibility: 'hidden'
  },
  cardBack: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: theme.borderWidths.md,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surfaceInset
  },
  seal: {
    width: 44,
    height: 44,
    borderWidth: theme.borderWidths.md,
    borderStyle: 'dashed',
    borderColor: theme.colors.points,
    borderRadius: theme.radii.pill
  },
  cardFront: {
    flex: 1,
    overflow: 'hidden',
    borderWidth: theme.borderWidths.md,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surfaceInset
  },
  photo: {
    flex: 1
  },
  cardFooter: {
    padding: theme.spacing.sm,
    backgroundColor: theme.colors.surfaceInset
  },
  cardName: {
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  overall: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    letterSpacing: 1.5
  },
  cardPoints: (won: boolean) => ({
    color: won ? theme.colors.points : theme.colors.textSecondary,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.bold
  }),
  winnerBorder: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: theme.borderWidths.lg,
    borderColor: theme.colors.points,
    borderRadius: theme.radii.xl
  },
  tagSlot: {
    height: 28,
    alignItems: 'center',
    justifyContent: 'center'
  },
  winnerTag: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.points
  },
  winnerTagText: {
    color: theme.colors.onPoints,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  },
  sealed: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  scoreBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surface
  },
  scoreName: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.medium
  },
  scoreValue: {
    color: theme.colors.points,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold
  },
  button: (pressed: boolean) => ({
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderRadius: theme.radii.lg,
    backgroundColor: pressed ? theme.colors.primaryActive : theme.colors.primary
  }),
  buttonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  }
}))
