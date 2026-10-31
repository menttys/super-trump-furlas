import { useNavigation } from '@react-navigation/native'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { DECK_SIZE, MAX_POINTS, useGames } from '@/hooks/useGames'

export function CardForm() {
  const { theme } = useUnistyles()
  const navigation = useNavigation()
  const { draftCards, addCard } = useGames()
  const [name, setName] = useState('')
  const [points, setPoints] = useState('')

  const value = Number(points)
  const validPoints = points !== '' && Number.isInteger(value) && value >= 0 && value <= MAX_POINTS
  const canAdd = name.trim().length > 0 && validPoints

  const add = () => {
    if (!canAdd) return
    addCard({ name: name.trim(), points: value })
    navigation.goBack()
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
            Card {draftCards.length + 1} of {DECK_SIZE}
          </Text>
        </View>

        <View style={styles.photo}>
          <Text style={styles.photoTitle}>Photo placeholder</Text>
          <Text style={styles.photoHint}>Image picker coming soon</Text>
        </View>

        <View style={styles.fields}>
          <View style={styles.nameField}>
            <Text style={styles.label}>Name</Text>
            <TextInput
              autoFocus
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
              keyboardType='number-pad'
              maxLength={4}
              onChangeText={(text) => setPoints(text.replace(/[^0-9]/g, ''))}
              placeholder={`0–${MAX_POINTS}`}
              placeholderTextColor={theme.colors.textMuted}
              style={[styles.input(points.length === 0), styles.pointsInput(points !== '' && !validPoints)]}
              value={points}
            />
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable onPress={() => navigation.goBack()} style={styles.cancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            disabled={!canAdd}
            onPress={add}
            style={({ pressed }) => styles.add(pressed, canAdd)}
          >
            <Text style={styles.addText}>Add to deck</Text>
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
