import { Pressable, Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { GamePhoto } from '@/components/GamePhoto'
import type { HandCard } from '@/hooks/useWorker'

type LabelProps = {
  name: string
  value: number | string
  used?: boolean
}

// A hand card's name and value; the flying card reuses it so the two look the same
export function HandCardLabel({ name, value, used = false }: LabelProps) {
  return (
    <>
      <Text numberOfLines={1} style={styles.name(used)}>
        {name}
      </Text>
      <Text style={styles.points(used)}>{value}</Text>
    </>
  )
}

type Props = {
  gameId: string
  cards: HandCard[]
  // Card id -> the round it was played in
  usedRounds: Map<string, number>
  selectedId: string | null
  disabled: boolean
  cardHeight: number
  valueOf: (card: HandCard) => number
  onPick: (card: HandCard) => void
  registerRef: (id: string, node: View | null) => void
}

export function Hand(props: Props) {
  const { gameId, cards, usedRounds, selectedId, disabled, cardHeight, valueOf } = props
  const { onPick, registerRef } = props

  if (cards.length === 0) {
    return <Text style={styles.muted}>You have no cards in this game yet</Text>
  }

  return (
    <View style={styles.hand}>
      {cards.map((card) => {
        const usedRound = usedRounds.get(card.id)
        const used = usedRound !== undefined
        return (
          <Pressable
            disabled={used || disabled}
            key={card.id}
            onPress={() => onPick(card)}
            ref={(node) => registerRef(card.id, node)}
            style={styles.card(card.id === selectedId, used, cardHeight)}
          >
            <GamePhoto
              cardId={card.id}
              gameId={gameId}
              hasPhoto={card.hasPhoto}
              icon={false}
              style={styles.photo}
            />
            <View style={styles.footer}>
              <HandCardLabel
                name={card.name}
                used={used}
                value={used ? `R${usedRound}` : valueOf(card)}
              />
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  muted: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  hand: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs
  },
  card: (selected: boolean, used: boolean, height: number) => ({
    height,
    aspectRatio: 0.75,
    overflow: 'hidden',
    borderWidth: selected ? theme.borderWidths.md : theme.borderWidths.sm,
    borderColor: selected ? theme.colors.points : theme.colors.border,
    borderRadius: theme.radii.md,
    opacity: used ? 0.5 : 1
  }),
  photo: {
    flex: 1
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 4,
    backgroundColor: theme.colors.surfaceInset
  },
  name: (used: boolean) => ({
    color: used ? theme.colors.textMuted : theme.colors.text,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold
  }),
  points: (used: boolean) => ({
    color: used ? theme.colors.textMuted : theme.colors.points,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  })
}))
