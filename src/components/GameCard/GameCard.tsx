import { Pressable, Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { theme } from '@/styles/theme'

export type GameResult = 'won' | 'lost' | 'draw' | 'none'

export type GameBadge = 'yourTurn' | 'offline' | 'viewer' | 'none'

export type Game = {
  id: string
  name: string
  opponent?: string
  detail: string
  score: string
  badge: GameBadge
  result?: GameResult
  // One entry per round, for the progress strip of a game that isn't finished
  rounds?: ('win' | 'loss' | 'draw' | 'none')[]
  initial?: string
}

// Fixed so lists can skip measuring rows: the score box plus the card's padding and border
export const GAME_CARD_HEIGHT = theme.sizes.button + theme.spacing.sm + theme.borderWidths.sm

const BADGE_LABELS: Record<Exclude<GameBadge, 'none'>, string> = {
  yourTurn: 'Your move',
  offline: 'Offline',
  viewer: 'Viewer'
}

const RESULT_ICONS: Record<GameResult, string> = { won: '✓', lost: '✕', draw: '=', none: '•' }

const RESULT_LABELS: Record<GameResult, string> = {
  won: 'WON',
  lost: 'LOST',
  draw: 'DRAW',
  none: ''
}

export function GameCard({ game, onPress }: { game: Game; onPress?: () => void }) {
  const result = game.result ?? 'none'
  if (result === 'none' && game.rounds?.length) {
    return <InProgressCard game={game} onPress={onPress} />
  }
  const label =
    result === 'none' && game.badge !== 'none' ? BADGE_LABELS[game.badge] : RESULT_LABELS[result]
  return (
    <Pressable onPress={onPress} style={({ pressed }) => styles.card(pressed, result)}>
      <View style={styles.icon(result)}>
        <Text style={styles.iconText(result)}>{RESULT_ICONS[result]}</Text>
      </View>
      <View style={styles.info}>
        <Text numberOfLines={1} style={styles.name}>
          {game.name}
        </Text>
        <Text numberOfLines={1} style={styles.detail}>
          {game.opponent ? `vs ${game.opponent} · ` : ''}
          {game.detail}
        </Text>
      </View>
      <View style={styles.result}>
        <Text style={styles.score(result)}>{game.score}</Text>
        {label !== '' && <Text style={styles.scoreLabel(result)}>{label.toUpperCase()}</Text>}
      </View>
    </Pressable>
  )
}

function InProgressCard({ game, onPress }: { game: Game; onPress?: () => void }) {
  const mine = game.badge === 'yourTurn'
  return (
    <Pressable onPress={onPress} style={({ pressed }) => styles.progressCard(pressed, mine)}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{(game.initial ?? '?').toUpperCase()}</Text>
      </View>
      <View style={styles.info}>
        <View style={styles.progressTop}>
          <View style={styles.info}>
            <Text numberOfLines={1} style={styles.name}>
              {game.name}
            </Text>
            <Text numberOfLines={2} style={styles.detail}>
              {game.opponent ? `vs ${game.opponent} · ` : ''}
              {game.detail}
            </Text>
          </View>
          {game.badge !== 'none' && (
            <Text style={styles.pill(mine)}>{BADGE_LABELS[game.badge]}</Text>
          )}
        </View>
        <View style={styles.strip}>
          {game.rounds?.map((outcome, i) => (
            <View key={i} style={styles.segment(outcome)} />
          ))}
          <Text style={styles.stripScore}>
            {game.score === '0-0' ? '–' : game.score.replace('-', '–')}
          </Text>
        </View>
      </View>
    </Pressable>
  )
}

const resultColor = (result: GameResult) =>
  result === 'won'
    ? theme.colors.win
    : result === 'lost'
      ? theme.colors.loss
      : result === 'draw'
        ? theme.colors.points
        : theme.colors.surfaceRaised

const styles = StyleSheet.create((theme) => ({
  progressCard: (pressed: boolean, mine: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderColor: mine ? theme.colors.points : theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: pressed ? theme.colors.surfaceRaised : theme.colors.surface
  }),
  avatar: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.placeholder
  },
  avatarText: {
    color: theme.colors.opponent,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  progressTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.xs
  },
  pill: (mine: boolean) => ({
    overflow: 'hidden',
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: 4,
    borderWidth: theme.borderWidths.sm,
    borderColor: mine ? theme.colors.points : theme.colors.borderStrong,
    borderRadius: theme.radii.pill,
    backgroundColor: mine ? theme.colors.points : 'transparent',
    color: mine ? theme.colors.onPoints : theme.colors.textSecondary,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold
  }),
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: theme.spacing.xs
  },
  segment: (outcome: 'win' | 'loss' | 'draw' | 'none') => ({
    flex: 1,
    height: 6,
    borderRadius: theme.radii.pill,
    backgroundColor:
      outcome === 'win'
        ? theme.colors.win
        : outcome === 'loss'
          ? theme.colors.loss
          : outcome === 'draw'
            ? theme.colors.textMuted
            : theme.colors.surfaceRaised
  }),
  stripScore: {
    marginLeft: 4,
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  card: (pressed: boolean, result: GameResult) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    height: GAME_CARD_HEIGHT,
    padding: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderColor:
      result === 'won'
        ? theme.colors.winBorder
        : result === 'lost'
          ? theme.colors.lossBorder
          : result === 'draw'
            ? theme.colors.drawBorder
            : theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor:
      result === 'won'
        ? theme.colors.winSoft
        : result === 'lost'
          ? theme.colors.lossSoft
          : result === 'draw'
            ? theme.colors.drawSoft
            : pressed
              ? theme.colors.surfaceRaised
              : theme.colors.surface
  }),
  icon: (result: GameResult) => ({
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.pill,
    backgroundColor: resultColor(result)
  }),
  iconText: (result: GameResult) => ({
    color: result === 'none' ? theme.colors.textMuted : theme.colors.onPrimary,
    fontSize: 16,
    fontWeight: theme.fontWeights.bold
  }),
  info: {
    flex: 1,
    gap: 2
  },
  name: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  detail: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  result: {
    alignItems: 'flex-end',
    gap: 2
  },
  score: (result: GameResult) => ({
    color: result === 'none' ? theme.colors.textSecondary : resultColor(result),
    fontFamily: theme.fonts.display,
    fontSize: 20,
    fontWeight: theme.fontWeights.bold
  }),
  scoreLabel: (result: GameResult) => ({
    color: result === 'none' ? theme.colors.textMuted : resultColor(result),
    fontSize: 10,
    fontWeight: theme.fontWeights.bold,
    letterSpacing: 1
  })
}))
