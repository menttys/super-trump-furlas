import { useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { DECK_SIZE, MAX_POINTS } from '@/hooks/useGames'
import { useWorker } from '@/hooks/useWorker'
import { RootRoutes } from '@/navigation/routes'
import { RootStackParamList } from '@/navigation/types/navigation'
import { cardKey, toDeck } from '@/utils/deck'
import { createRef } from '@/utils/ref'

export function CardForm() {
  const { theme } = useUnistyles()
  const navigation = useNavigation()
  const { params } = useRoute<RouteProp<RootStackParamList, RootRoutes.CARD_FORM>>()
  const { games, results, send } = useWorker()
  const [name, setName] = useState('')
  const [points, setPoints] = useState('')
  const [ref, setRef] = useState<string | null>(null)

  const result = ref ? results[ref] : undefined
  const saving = result?.status === 'pending'
  const saved = result?.status === 'done'

  const value = Number(points)
  const validPoints = points !== '' && Number.isInteger(value) && value >= 0 && value <= MAX_POINTS

  const game = games.find(({ id }) => id === params.gameId)
  const deck = game ? toDeck(game.entries) : []
  // The other player can add the last card while this sheet is open. While saving, a full deck
  // may well be this card arriving ahead of its confirmation
  const full = deck.length >= DECK_SIZE && !saving && !saved
  const canAdd = !!game?.writable && !full && !saving && name.trim().length > 0 && validPoints

  useEffect(() => {
    if (saved) navigation.goBack()
  }, [saved, navigation])

  const add = () => {
    if (!game || !canAdd) return
    const id = `${Date.now()}-${game.writerKey.slice(0, 8)}`
    const nextRef = createRef()
    setRef(nextRef)
    send({
      type: 'add',
      ref: nextRef,
      gameId: game.id,
      key: cardKey(id),
      value: JSON.stringify({ id, name: name.trim(), points: value, author: game.writerKey })
    })
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <Pressable onPress={() => navigation.goBack()} style={styles.backdrop} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.title}>New card</Text>
          <Text style={styles.step}>
            {full ? `${DECK_SIZE} of ${DECK_SIZE}` : `Card ${deck.length + 1} of ${DECK_SIZE}`}
          </Text>
        </View>

        {full && (
          <Text style={styles.full}>
            The deck is full: your opponent added the last card. Close this to see the deck.
          </Text>
        )}

        <View style={styles.photo}>
          <Text style={styles.photoTitle}>Photo placeholder</Text>
          <Text style={styles.photoHint}>Image picker coming soon</Text>
        </View>

        <View style={styles.fields}>
          <View style={styles.nameField}>
            <Text style={styles.label}>Name</Text>
            <TextInput
              autoFocus
              editable={!saving}
              onChangeText={setName}
              placeholder='Card name'
              placeholderTextColor={theme.colors.textMuted}
              style={styles.input(name.length === 0)}
              value={name}
            />
          </View>
          <View style={styles.pointsField}>
            <Text style={styles.label}>Points</Text>
            <TextInput
              editable={!saving}
              keyboardType='number-pad'
              maxLength={4}
              onChangeText={(text) => setPoints(text.replace(/[^0-9]/g, ''))}
              placeholder={`0–${MAX_POINTS}`}
              placeholderTextColor={theme.colors.textMuted}
              style={[
                styles.input(points.length === 0),
                styles.pointsInput(points !== '' && !validPoints)
              ]}
              value={points}
            />
          </View>
        </View>

        {result?.status === 'error' && <Text style={styles.error}>{result.message}</Text>}

        <View style={styles.actions}>
          <Pressable onPress={() => navigation.goBack()} style={styles.cancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            disabled={!canAdd}
            onPress={add}
            style={({ pressed }) => styles.add(pressed, canAdd)}
          >
            <Text style={styles.addText}>{saving ? 'Adding…' : 'Add to deck'}</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    justifyContent: 'flex-end'
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject
  },
  sheet: {
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    paddingBottom: rt.insets.bottom + theme.spacing.md,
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
  step: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  photo: {
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: theme.borderWidths.sm,
    borderStyle: 'dashed',
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.placeholder
  },
  full: {
    padding: theme.spacing.xs,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface,
    color: theme.colors.primary,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  photoTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  photoHint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  fields: {
    flexDirection: 'row',
    gap: theme.spacing.xs
  },
  nameField: {
    flex: 2,
    gap: 6
  },
  pointsField: {
    flex: 1,
    gap: 6
  },
  label: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  input: (isEmpty: boolean) => ({
    height: theme.sizes.input,
    paddingHorizontal: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.input,
    color: theme.colors.text,
    // Smaller size only while the placeholder is showing
    fontSize: isEmpty ? theme.fontSizes.sm : theme.fontSizes.md
  }),
  pointsInput: (invalid: boolean) => ({
    borderColor: invalid ? theme.colors.primary : theme.colors.points,
    color: theme.colors.points,
    fontWeight: theme.fontWeights.bold,
    textAlign: 'center'
  }),
  error: {
    color: theme.colors.loss,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.xs
  },
  cancel: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.lg
  },
  cancelText: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  add: (pressed: boolean, enabled: boolean) => ({
    flex: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderRadius: theme.radii.lg,
    backgroundColor: pressed ? theme.colors.primaryActive : theme.colors.primary,
    opacity: enabled ? 1 : 0.5
  }),
  addText: {
    color: theme.colors.onPrimary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  }
}))
