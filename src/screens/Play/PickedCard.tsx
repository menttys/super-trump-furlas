import type { Ref } from 'react'
import { Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { CardPhoto } from '@/components/CardPhoto'
import { GamePhoto } from '@/components/GamePhoto'
import type { HandCard } from '@/hooks/useWorker'

type Props = {
  // The flight lands here, so the hand card is measured against it
  ref?: Ref<View>
  gameId: string
  selected?: HandCard
  // Name and value only show once the flying card has landed
  arrived: boolean
  statName?: string
  value: number
  height: number
}

// The big card showing the current pick
export function PickedCard({ ref, gameId, selected, arrived, statName, value, height }: Props) {
  return (
    <View style={styles.preview}>
      <View ref={ref} style={styles.card(!!selected, height)}>
        {selected ? (
          <GamePhoto
            cardId={selected.id}
            gameId={gameId}
            hasPhoto={selected.hasPhoto}
            style={styles.photo}
          />
        ) : (
          <CardPhoto style={styles.photo} />
        )}
        <View style={styles.footer}>
          <View style={styles.info}>
            <Text style={styles.overall}>{(statName ?? 'Overall').toUpperCase()}</Text>
            <Text numberOfLines={1} style={styles.name}>
              {selected ? (arrived ? selected.name : '') : 'Pick a card'}
            </Text>
          </View>
          <Text style={styles.points}>{selected ? (arrived ? value : '') : '–'}</Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  preview: {
    alignItems: 'center'
  },
  card: (active: boolean, height: number) => ({
    height,
    aspectRatio: 0.77,
    overflow: 'hidden',
    borderWidth: theme.borderWidths.md,
    borderColor: active ? theme.colors.points : theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surfaceInset
  }),
  photo: {
    flex: 1
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.sm,
    backgroundColor: theme.colors.surfaceInset
  },
  info: {
    flex: 1
  },
  overall: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    letterSpacing: 1.5
  },
  name: {
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold
  },
  points: {
    color: theme.colors.points,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.bold
  }
}))
