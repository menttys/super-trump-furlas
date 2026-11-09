import { useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useMemo } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { useWorker } from '@/hooks/useWorker'
import { GamesRoutes } from '@/navigation/routes'
import { GamesStackParamList } from '@/navigation/types/navigation'
import { toPlayState } from '@/utils/play'

export function GameOver() {
  const { theme } = useUnistyles()
  const navigation = useNavigation<StackNavigationProp<GamesStackParamList>>()
  const { params } = useRoute<RouteProp<GamesStackParamList, GamesRoutes.GAME_OVER>>()
  const { games } = useWorker()

  const game = games.find(({ id }) => id === params.gameId)
  const play = useMemo(() => (game ? toPlayState(game) : null), [game])

  const back = () => navigation.popTo(GamesRoutes.HOME)

  if (!play) {
    return (
      <LinearGradient
        colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
        style={styles.container}
      >
        <Text style={styles.muted}>Game not found</Text>
      </LinearGradient>
    )
  }

  const { myScore, opponentScore } = play
  const title =
    myScore > opponentScore
      ? `You win ${myScore}–${opponentScore}`
      : myScore < opponentScore
        ? `You lose ${myScore}–${opponentScore}`
        : `A draw, ${myScore}–${opponentScore}`
  const result = myScore > opponentScore ? 'win' : myScore < opponentScore ? 'loss' : 'draw'
  const symbol = { win: '✓', loss: '✕', draw: '=' }[result]
  const opponentName = play.opponent ?? 'Opponent'

  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={styles.container}
    >
      <StatusBar style='light' />
      <View style={styles.header}>
        <Pressable accessibilityLabel='Back' hitSlop={12} onPress={back}>
          <Text style={styles.back}>←</Text>
        </Pressable>
        <Text numberOfLines={1} style={styles.gameName}>
          {play.name}
        </Text>
      </View>

      <View style={styles.hero}>
        <View style={styles.badge(result)}>
          <View style={styles.badgeRing}>
            <Text style={styles.check}>{symbol}</Text>
          </View>
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>Every seal matched. Fair game.</Text>
      </View>

      <ScrollView contentContainerStyle={styles.rounds} style={styles.scroll}>
        {play.results.map(({ round, mine, theirs, outcome, stat, leader, myValue, theirValue }) => (
          <View key={round} style={styles.row(outcome)}>
            <View style={styles.rowRoundBox}>
              <Text style={styles.rowRound}>
                R{round}
                {stat ? ` · ${stat.abbr}` : ''}
              </Text>
              {leader ? (
                <Text style={styles.rowLeader(leader)}>
                  {leader === 'me' ? 'You led' : `${opponentName} led`}
                </Text>
              ) : null}
            </View>
            <Text numberOfLines={1} style={styles.rowName}>
              {mine?.name ?? '?'}
            </Text>
            <Text style={styles.rowPoints(outcome === 'win' ? 'me' : 'none')}>
              {mine ? myValue : '–'}
            </Text>
            <Text style={styles.rowVs}>vs</Text>
            <Text numberOfLines={1} style={[styles.rowName, styles.rowTheirName]}>
              {theirs?.name ?? opponentName}
            </Text>
            <Text style={styles.rowPoints(outcome === 'loss' ? 'them' : 'none')}>
              {theirs ? theirValue : '–'}
            </Text>
          </View>
        ))}
      </ScrollView>
    </LinearGradient>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  rowRoundBox: {
    minWidth: 56
  },
  rowLeader: (leader: 'me' | 'opponent') => ({
    color: leader === 'me' ? theme.colors.primary : theme.colors.opponent,
    fontSize: 10
  }),
  container: {
    flex: 1,
    gap: theme.spacing.lg,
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
    justifyContent: 'space-between',
    gap: theme.spacing.md
  },
  back: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.lg
  },
  gameName: {
    flex: 1,
    textAlign: 'right',
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  hero: {
    alignItems: 'center',
    gap: theme.spacing.xs
  },
  badge: (result: 'win' | 'loss' | 'draw') => ({
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.pill,
    backgroundColor: result === 'loss' ? theme.colors.loss : theme.colors.win
  }),
  badgeRing: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: theme.borderWidths.md,
    borderStyle: 'dashed',
    borderColor: theme.colors.onResult,
    borderRadius: theme.radii.pill
  },
  check: {
    color: theme.colors.onResult,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xl + 8,
    fontWeight: theme.fontWeights.bold
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.sm
  },
  scroll: {
    flex: 1
  },
  rounds: {
    gap: theme.spacing.xs
  },
  row: (outcome: 'win' | 'loss' | 'draw') => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderColor: outcome === 'win' ? 'rgba(245, 196, 81, 0.4)' : theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface
  }),
  rowRound: {
    width: 26,
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold
  },
  rowName: {
    flex: 1,
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  rowTheirName: {
    textAlign: 'right'
  },
  rowVs: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs
  },
  rowPoints: (winner: 'me' | 'them' | 'none') => ({
    minWidth: 28,
    textAlign: 'right',
    color:
      winner === 'me'
        ? theme.colors.points
        : winner === 'them'
          ? theme.colors.opponent
          : theme.colors.textSecondary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  }),
  secondary: {
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.lg
  },
  secondaryText: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  }
}))
