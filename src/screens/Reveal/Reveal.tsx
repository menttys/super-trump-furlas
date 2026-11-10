import { useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { useCallback, useMemo } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'

import { ScreenBackground } from '@/components/ScreenBackground'
import { SkeletonGroup } from '@/components/Skeleton'
import { useCountdown } from '@/hooks/useCountdown'
import { useRevealAnimation } from '@/hooks/useRevealAnimation'
import { useWorker } from '@/hooks/useWorker'
import { GamesRoutes } from '@/navigation/routes'
import { GamesStackParamList } from '@/navigation/types/navigation'
import { toPlayState } from '@/utils/play'
import { getHeadline, getKicker, scoreUpTo } from '@/utils/reveal'
import { leaderFor } from '@/utils/stats'

import { RevealCard } from './RevealCard'
import { RevealSkeleton } from './RevealSkeleton'
import { ScoreBox } from './ScoreBox'

const AUTO_STATS_SECONDS = 20

export function Reveal() {
  const navigation = useNavigation<StackNavigationProp<GamesStackParamList>>()
  const { params } = useRoute<RouteProp<GamesStackParamList, GamesRoutes.REVEAL>>()
  const { games, ready } = useWorker()

  const game = games.find(({ id }) => id === params.gameId)
  const play = useMemo(() => (game ? toPlayState(game) : null), [game])
  const result = play?.results[params.round - 1]

  const { flip, verdict, verdictStyle } = useRevealAnimation()

  const total = play?.hand.length ?? 0
  const last = total > 0 && params.round >= total

  const toStats = useCallback(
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

  const secondsLeft = useCountdown(AUTO_STATS_SECONDS, last, toStats)

  if (!game || !play || !result) {
    return (
      <ScreenBackground style={styles.container}>
        {ready ? (
          <Text style={styles.muted}>Round not found</Text>
        ) : (
          <SkeletonGroup>
            <RevealSkeleton />
          </SkeletonGroup>
        )}
      </ScreenBackground>
    )
  }

  const opponentName = play.opponent ?? 'Opponent'
  const { stat } = result
  const score = scoreUpTo(play.results, params.round)

  const iPickNext = (leaderFor(params.round + 1) === 'host') === (game.hostKey === game.writerKey)
  const nextPicker =
    play.stats.length > 0 && !last ? (iPickNext ? 'you pick' : `${opponentName} picks`) : undefined

  const next = () => {
    if (last) toStats()
    else navigation.goBack()
  }

  const cardProps = {
    gameId: game.id,
    result,
    stats: play.stats,
    flip,
    verdict,
    verdictStyle
  }

  return (
    <ScreenBackground diagonal style={styles.container}>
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
        <Text style={styles.kicker}>{getKicker(result, opponentName)}</Text>
        <Text style={styles.headline}>
          {getHeadline(result.outcome, result.myValue, result.theirValue)}
        </Text>
      </Animated.View>

      <View style={styles.cards}>
        <RevealCard card={result.mine} mine name='You' {...cardProps} />
        <RevealCard card={result.theirs} mine={false} name={opponentName} {...cardProps} />
      </View>

      <ScoreBox
        myScore={score.mine}
        nextPicker={nextPicker}
        opponentName={opponentName}
        theirScore={score.theirs}
      />

      <Pressable onPress={next} style={({ pressed }) => styles.button(pressed)}>
        <Text style={styles.buttonText}>
          {last ? `See results (${secondsLeft}s)` : 'Next round'}
        </Text>
      </Pressable>
    </ScreenBackground>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingTop: rt.insets.top + theme.spacing.md,
    paddingBottom: theme.sizes.tabBar + theme.spacing.md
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
