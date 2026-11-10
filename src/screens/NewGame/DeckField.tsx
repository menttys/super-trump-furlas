import { Pressable, Text, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { CardPhoto } from '@/components/CardPhoto'
import { Skeleton, SkeletonGroup } from '@/components/Skeleton'
import type { SavedDeck } from '@/hooks/useWorker'
import { statAbbreviations } from '@/utils/deckPicker'

type Props = {
  ready: boolean
  hasDecks: boolean
  deck: SavedDeck | undefined
  onPress: () => void
}

// Shows the picked saved deck (or "New deck") and opens the picker
export function DeckField({ ready, hasDecks, deck, onPress }: Props) {
  const { theme } = useUnistyles()

  if (!ready) {
    return (
      <SkeletonGroup>
        <Text style={styles.label}>Deck</Text>
        <View accessibilityLabel='Loading saved decks' style={styles.field}>
          <Skeleton
            height={theme.sizes.touchTarget}
            radius={theme.radii.sm}
            width={theme.sizes.touchTarget}
          />
          <View style={styles.skeletonText}>
            <Skeleton height={14} width='50%' />
            <Skeleton height={10} width='70%' />
          </View>
          <Skeleton height={14} width={52} />
        </View>
      </SkeletonGroup>
    )
  }

  if (!hasDecks) return null

  return (
    <>
      <Text style={styles.label}>Deck</Text>
      <Pressable
        accessibilityHint='Opens the deck picker'
        accessibilityRole='button'
        onPress={onPress}
        style={styles.field}
      >
        <View style={styles.thumb}>
          {deck ? (
            <CardPhoto icon={false} style={styles.thumbPhoto} />
          ) : (
            <Text style={styles.thumbIcon}>⊕</Text>
          )}
        </View>
        <View style={styles.text}>
          <Text numberOfLines={1} style={styles.name}>
            {deck ? deck.name : 'New deck'}
          </Text>
          <Text numberOfLines={1} style={styles.helper}>
            {deck
              ? `${deck.count} cards · ${statAbbreviations(deck.stats)}`
              : 'Create your own stats'}
          </Text>
        </View>
        <Text style={styles.change}>Change</Text>
      </Pressable>
    </>
  )
}

const styles = StyleSheet.create((theme) => ({
  label: {
    marginTop: theme.spacing.xs,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.xs,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface
  },
  thumb: {
    width: theme.sizes.touchTarget,
    height: theme.sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.placeholder
  },
  thumbPhoto: {
    width: '100%',
    height: '100%',
    backgroundColor: theme.colors.deckTints[0]
  },
  thumbIcon: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.lg
  },
  text: {
    flex: 1
  },
  skeletonText: {
    flex: 1,
    gap: theme.spacing.xs
  },
  name: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  helper: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs
  },
  change: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  }
}))
