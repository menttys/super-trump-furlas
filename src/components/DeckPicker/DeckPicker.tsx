import { useEffect, useState } from 'react'
import { Alert, FlatList, Modal, Pressable, Text, TextInput, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { CardPhoto } from '@/components/CardPhoto'
import type { SavedDeck } from '@/hooks/useWorker'
import { DECK_SORTS, DeckSort, pickableDecks, statAbbreviations } from '@/utils/deckPicker'

const NEW_DECK = 'new-deck'
const OPEN_DURATION = 260
const CLOSE_DURATION = 200
// Where the sheet starts before its height is measured: far enough to be off screen
const OFFSCREEN = 2000
// Fills the last row so a lone deck keeps its column width
const SPACER = 'spacer'
// A 2×2 grid of card-shaped tiles, numbered so each one gets its own colour
const THUMBNAIL_ROWS = [
  [0, 1],
  [2, 3]
]

type DeckPickerProps = {
  visible: boolean
  decks: SavedDeck[]
  selectedId: string | null
  // null picks "New deck": the player builds their own stats
  onPick: (deck: SavedDeck | null) => void
  onDelete: (deck: SavedDeck) => void
  onClose: () => void
}

type Tile = SavedDeck | typeof NEW_DECK | typeof SPACER

// Same deck, same colours every time it is shown
function tintIndex(deckId: string, tile: number, tints: number) {
  let hash = tile * 31
  for (let i = 0; i < deckId.length; i++) hash = (hash * 33 + deckId.charCodeAt(i)) >>> 0
  return hash % tints
}

export function DeckPicker({
  visible,
  decks,
  selectedId,
  onPick,
  onDelete,
  onClose
}: DeckPickerProps) {
  const { theme } = useUnistyles()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(DeckSort.RECENT)
  // The Modal stays mounted while the sheet slides out, then unmounts
  const [mounted, setMounted] = useState(visible)
  const progress = useSharedValue(0)
  const sheetHeight = useSharedValue(OFFSCREEN)

  useEffect(() => {
    if (visible) {
      setMounted(true)
      progress.value = withTiming(1, { duration: OPEN_DURATION })
      return
    }
    progress.value = withTiming(0, { duration: CLOSE_DURATION }, (finished) => {
      if (finished) scheduleOnRN(setMounted, false)
    })
  }, [visible, progress])

  // The backdrop only fades; the sheet alone slides
  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }))
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * sheetHeight.value }]
  }))

  const matches = pickableDecks(decks, query, sort)
  const tiles: Tile[] = [
    NEW_DECK,
    ...matches,
    ...(matches.length % 2 === 0 ? ([SPACER] as const) : [])
  ]

  const confirmDelete = (deck: SavedDeck) =>
    Alert.alert(`Delete “${deck.name}”?`, 'The saved deck and its card photos are removed.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(deck) }
    ])

  const renderTile = ({ item }: { item: Tile }) => {
    if (item === SPACER) return <View style={styles.spacer} />
    if (item === NEW_DECK) {
      return (
        <Pressable
          accessibilityRole='button'
          onPress={() => onPick(null)}
          style={styles.newTile(selectedId === null)}
        >
          <Text style={styles.newIcon}>⊕</Text>
          <Text style={styles.newTitle}>New deck</Text>
          <Text style={styles.tileSub}>Create your own stats</Text>
        </Pressable>
      )
    }
    const tints = theme.colors.deckTints
    return (
      <Pressable
        accessibilityHint='Long press to delete'
        accessibilityRole='button'
        onLongPress={() => confirmDelete(item)}
        onPress={() => onPick(item)}
        style={styles.tile(item.id === selectedId)}
      >
        <View style={styles.thumbnail}>
          {THUMBNAIL_ROWS.map((row) => (
            <View key={row.join()} style={styles.thumbnailRow}>
              {row.map((tile) => (
                <CardPhoto icon={false} key={tile} style={styles.thumbnailTile}>
                  <View
                    style={[
                      styles.thumbnailTint,
                      { backgroundColor: tints[tintIndex(item.id, tile, tints.length)] }
                    ]}
                  />
                </CardPhoto>
              ))}
            </View>
          ))}
        </View>
        <Text numberOfLines={1} style={styles.tileTitle}>
          {item.name}
        </Text>
        <Text numberOfLines={1} style={styles.tileSub}>
          {statAbbreviations(item.stats)}
        </Text>
      </Pressable>
    )
  }

  return (
    <Modal animationType='none' onRequestClose={onClose} transparent visible={mounted}>
      <View style={styles.container}>
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable accessibilityLabel='Close' onPress={onClose} style={styles.backdropPress} />
        </Animated.View>
        <Animated.View
          onLayout={({ nativeEvent }) => {
            sheetHeight.value = nativeEvent.layout.height
          }}
          style={[styles.sheet, sheetStyle]}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>Choose a deck</Text>
            <Pressable accessibilityLabel='Close' hitSlop={12} onPress={onClose}>
              <Text style={styles.close}>✕</Text>
            </Pressable>
          </View>
          <TextInput
            autoCorrect={false}
            clearButtonMode='while-editing'
            onChangeText={setQuery}
            placeholder={`Search ${decks.length} ${decks.length === 1 ? 'deck' : 'decks'}`}
            placeholderTextColor={theme.colors.textMuted}
            returnKeyType='search'
            style={styles.search}
            value={query}
          />
          <View style={styles.sorts}>
            {DECK_SORTS.map((option) => (
              <Pressable
                accessibilityRole='button'
                accessibilityState={{ selected: option === sort }}
                key={option}
                onPress={() => setSort(option)}
                style={styles.sort(option === sort)}
              >
                <Text style={styles.sortText(option === sort)}>{option}</Text>
              </Pressable>
            ))}
          </View>
          <FlatList
            columnWrapperStyle={styles.row}
            contentContainerStyle={styles.grid}
            data={tiles}
            keyboardShouldPersistTaps='handled'
            keyExtractor={(item) => (typeof item === 'string' ? item : item.id)}
            ListFooterComponent={
              matches.length === 0 ? (
                <Text style={styles.empty}>No saved deck matches “{query.trim()}”.</Text>
              ) : null
            }
            numColumns={2}
            renderItem={renderTile}
          />
        </Animated.View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    justifyContent: 'flex-end'
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.colors.surfaceInset
  },
  backdropPress: {
    flex: 1
  },
  sheet: {
    maxHeight: '85%',
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    paddingBottom: 0,
    borderTopLeftRadius: theme.radii.sheet,
    borderTopRightRadius: theme.radii.sheet,
    backgroundColor: theme.colors.overlayStart
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.borderStrong
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold
  },
  close: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.lg
  },
  search: {
    height: theme.sizes.touchTarget,
    paddingHorizontal: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.input,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md
  },
  sorts: {
    flexDirection: 'row',
    gap: theme.spacing.xs
  },
  sort: (active: boolean) => ({
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderWidth: theme.borderWidths.sm,
    borderColor: active ? theme.colors.points : theme.colors.borderStrong,
    borderRadius: theme.radii.pill,
    backgroundColor: active ? theme.colors.drawSoft : 'transparent'
  }),
  sortText: (active: boolean) => ({
    color: active ? theme.colors.points : theme.colors.text,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  }),
  grid: {
    gap: theme.spacing.sm,
    paddingBottom: rt.insets.bottom + theme.spacing.md
  },
  row: {
    gap: theme.spacing.sm
  },
  tile: (selected: boolean) => ({
    flex: 1,
    justifyContent: 'flex-start',
    gap: 4,
    padding: theme.spacing.xs,
    borderWidth: selected ? theme.borderWidths.md : theme.borderWidths.sm,
    borderColor: selected ? theme.colors.primary : theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: selected ? theme.colors.primarySoft : theme.colors.surface
  }),
  spacer: {
    flex: 1
  },
  newTile: (selected: boolean) => ({
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 150,
    padding: theme.spacing.xs,
    borderWidth: theme.borderWidths.md,
    borderStyle: 'dashed',
    borderColor: theme.colors.primary,
    borderRadius: theme.radii.xl,
    backgroundColor: selected ? theme.colors.primarySoft : 'transparent'
  }),
  newIcon: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.lg
  },
  newTitle: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  thumbnail: {
    gap: 2,
    marginBottom: 4,
    overflow: 'hidden',
    borderRadius: theme.radii.md
  },
  thumbnailRow: {
    flexDirection: 'row',
    gap: 2
  },
  thumbnailTile: {
    flex: 1,
    aspectRatio: 1.6
  },
  // The stripes art is opaque, so the deck colour sits on top and lets the stripes show through
  thumbnailTint: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.55
  },
  tileTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  tileSub: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold
  },
  empty: {
    paddingVertical: theme.spacing.md,
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm,
    textAlign: 'center'
  }
}))
