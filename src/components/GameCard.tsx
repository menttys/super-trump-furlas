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
}

// Fixed so lists can skip measuring rows: the score box plus the card's padding and border
export const GAME_CARD_HEIGHT =
  theme.sizes.button + theme.spacing.xs * 2 + theme.borderWidths.xs * 2

const BADGE_LABELS: Record<Exclude<GameBadge, 'none'>, string> = {
  yourTurn: 'Your turn',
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

const resultColor = (result: GameResult) =>
  result === 'won'
    ? theme.colors.win
    : result === 'lost'
      ? theme.colors.loss
      : result === 'draw'
        ? theme.colors.points
        : theme.colors.surfaceRaised

const styles = StyleSheet.create((theme) => ({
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
