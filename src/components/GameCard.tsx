import { Pressable, Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { theme } from '@/styles/theme'

export type GameResult = 'won' | 'lost' | 'draw' | 'none'

export type GameBadge = 'yourTurn' | 'offline' | 'none'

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
  theme.sizes.button + theme.spacing.sm * 2 + theme.borderWidths.sm * 2

const BADGE_LABELS: Record<Exclude<GameBadge, 'none'>, string> = {
  yourTurn: 'Your turn',
  offline: 'Offline'
}

export function GameCard({ game, onPress }: { game: Game; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => styles.card(pressed, game.result ?? 'none')}
    >
      <View style={styles.score(game.result ?? 'none')}>
        <Text style={styles.scoreText(game.badge === 'yourTurn')}>{game.score}</Text>
      </View>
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
        <View style={styles.badge(game.badge)}>
          <Text style={styles.badgeText(game.badge)}>{BADGE_LABELS[game.badge]}</Text>
        </View>
      )}
    </Pressable>
  )
}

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
  score: (result: GameResult) => ({
    width: theme.sizes.button,
    height: theme.sizes.button,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radii.md,
    backgroundColor:
      result === 'won'
        ? theme.colors.winSoft
        : result === 'lost'
          ? theme.colors.lossSoft
          : result === 'draw'
            ? theme.colors.drawSoft
            : theme.colors.surfaceRaised
  }),
  scoreText: (highlight: boolean) => ({
    color: highlight ? theme.colors.points : theme.colors.textSecondary,
    fontSize: theme.fontSizes.md,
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
  badge: (kind: GameBadge) => ({
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: 4,
    borderRadius: theme.radii.pill,
    borderWidth: kind === 'offline' ? theme.borderWidths.sm : 0,
    borderColor: theme.colors.borderStrong,
    backgroundColor: kind === 'yourTurn' ? theme.colors.points : 'transparent'
  }),
  badgeText: (kind: GameBadge) => ({
    color: kind === 'yourTurn' ? theme.colors.onPoints : theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold
  })
}))
