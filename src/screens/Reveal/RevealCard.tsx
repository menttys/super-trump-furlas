import { Text, View } from 'react-native'
import Animated from 'react-native-reanimated'
import type { AnimatedStyle, SharedValue } from 'react-native-reanimated'
import type { ViewStyle } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { CardPhoto } from '@/components/CardPhoto'
import { GamePhoto } from '@/components/GamePhoto'
import type { HandCard } from '@/hooks/useWorker'
import { valueOf } from '@/utils/play'
import type { RoundResult } from '@/utils/play'
import { playableStats } from '@/utils/stats'
import type { StatDef } from '@/utils/stats'

import { Face } from './Face'

type Props = {
  mine: boolean
  name: string
  card: HandCard | undefined
  gameId: string
  result: RoundResult
  // The game's custom stats; empty in games played on points only
  stats: StatDef[]
  flip: SharedValue<number>
  verdict: SharedValue<number>
  verdictStyle: AnimatedStyle<ViewStyle>
}

export function RevealCard({
  mine,
  name,
  card,
  gameId,
  result,
  stats,
  flip,
  verdict,
  verdictStyle
}: Props) {
  const won = result.outcome === (mine ? 'win' : 'loss')
  const lost = result.outcome === (mine ? 'loss' : 'win')
  const tampered = result.tampered === (mine ? 'me' : 'opponent')
  const rotate = mine ? '-3deg' : '3deg'
  const { stat } = result

  return (
    <View style={styles.column}>
      <Text style={styles.who(mine)}>{name}</Text>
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
                gameId={gameId}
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
                {card ? (mine ? result.myValue : result.theirValue) : '–'}
              </Text>
              {card && stats.length > 0 ? (
                <View style={styles.grid}>
                  {playableStats(stats).map(({ id, abbr }) => (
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
        ) : tampered ? (
          <Text style={styles.tamper}>Seal mismatch · round not scored</Text>
        ) : !mine ? (
          <Text style={styles.sealed}>Seal verified</Text>
        ) : null}
      </View>
    </View>
  )
}

const gridCellBackground = (
  colors: { surface: string; points: string; drawSoft: string },
  chosen: boolean,
  won: boolean
) => {
  if (!chosen) return colors.surface
  return won ? colors.points : colors.drawSoft
}

const styles = StyleSheet.create((theme) => ({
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
  tamper: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    textAlign: 'center'
  },
  sealed: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  }
}))
