import { useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import * as ImageManipulator from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { useEffect, useState } from 'react'
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View
} from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { MAX_POINTS } from '@/hooks/useGames'
import { useWorker } from '@/hooks/useWorker'
import { RootRoutes } from '@/navigation/routes'
import { RootStackParamList } from '@/navigation/types/navigation'
import { cardKey, HALF_DECK, toDeck } from '@/utils/deck'
import { toPlayState } from '@/utils/play'
import { createRef } from '@/utils/ref'
import { OVERALL_ID, playableStats } from '@/utils/stats'

// Photos are shrunk before they are shared: they travel to the other phone as a vault file
const PHOTO_WIDTH = 600
const PHOTO_QUALITY = 0.7

export function CardForm() {
  const { theme } = useUnistyles()
  const navigation = useNavigation()
  const { params } = useRoute<RouteProp<RootStackParamList, RootRoutes.CARD_FORM>>()
  const { games, results, send } = useWorker()
  const [name, setName] = useState('')
  const [points, setPoints] = useState('')
  // One entry per custom stat id, plus Overall; used instead of `points` when the game has stats
  const [statValues, setStatValues] = useState<Record<string, string>>({})
  const [ref, setRef] = useState<string | null>(null)
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)

  const result = ref ? results[ref] : undefined
  const saving = result?.status === 'pending'
  const saved = result?.status === 'done'

  const game = games.find(({ id }) => id === params.gameId)
  const stats = game ? toPlayState(game).stats : []
  const custom = stats.length > 0
  const fields = playableStats(stats)

  const isValid = (text: string | undefined) => {
    const n = Number(text)
    return text !== undefined && text !== '' && Number.isInteger(n) && n >= 0 && n <= MAX_POINTS
  }
  const value = Number(points)
  const validPoints = custom ? fields.every(({ id }) => isValid(statValues[id])) : isValid(points)
  const mine = game ? toDeck(game.entries).filter(({ author }) => author === game.writerKey) : []
  // While saving, a full half may well be this card arriving ahead of its confirmation
  const full = mine.length >= HALF_DECK && !saving && !saved
  const canAdd = !!game?.writable && !full && !saving && name.trim().length > 0 && validPoints

  useEffect(() => {
    if (saved) navigation.goBack()
  }, [saved, navigation])

  const shrink = async (uri: string) => {
    try {
      const image = await ImageManipulator.ImageManipulator.manipulate(uri)
        .resize({ width: PHOTO_WIDTH })
        .renderAsync()
      const saved = await image.saveAsync({
        base64: true,
        compress: PHOTO_QUALITY,
        format: ImageManipulator.SaveFormat.JPEG
      })
      if (!saved.base64) throw new Error('No image data')
      setPhoto({ uri: saved.uri, base64: saved.base64 })
      setPhotoError(null)
    } catch {
      setPhotoError('Could not use that photo')
    }
  }

  const choose = async (source: 'camera' | 'library') => {
    const request =
      source === 'camera'
        ? ImagePicker.requestCameraPermissionsAsync
        : ImagePicker.requestMediaLibraryPermissionsAsync
    const permission = await request()
    if (!permission.granted) {
      setPhotoError(`Allow ${source === 'camera' ? 'camera' : 'photo'} access to add a photo`)
      return
    }
    const launch =
      source === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync
    const picked = await launch({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3] })
    if (!picked.canceled && picked.assets[0]) await shrink(picked.assets[0].uri)
  }

  const pickPhoto = () => {
    if (saving) return
    Alert.alert('Card photo', undefined, [
      { text: 'Take a photo', onPress: () => choose('camera') },
      { text: 'Choose from library', onPress: () => choose('library') },
      { text: 'Cancel', style: 'cancel' }
    ])
  }

  const add = () => {
    if (!game || !canAdd) return
    const id = `${Date.now()}-${game.writerKey.slice(0, 8)}`
    const nextRef = createRef()
    setRef(nextRef)
    const record = custom
      ? {
          id,
          name: name.trim(),
          // `points` mirrors Overall so screens that only know one value still work
          points: Number(statValues[OVERALL_ID]),
          values: Object.fromEntries(stats.map((stat) => [stat.id, Number(statValues[stat.id])])),
          overall: Number(statValues[OVERALL_ID]),
          author: game.writerKey
        }
      : { id, name: name.trim(), points: value, author: game.writerKey }
    send({
      type: 'add',
      ref: nextRef,
      gameId: game.id,
      key: cardKey(id),
      value: JSON.stringify(record),
      ...(photo ? { file: photo.base64 } : {})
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
            {full ? `${HALF_DECK} of ${HALF_DECK}` : `Card ${mine.length + 1} of ${HALF_DECK}`}
          </Text>
        </View>

        {full && (
          <Text style={styles.full}>
            You already added your half of the deck. Close this to see it.
          </Text>
        )}

        <Pressable accessibilityLabel='Card photo' onPress={pickPhoto} style={styles.photo}>
          {photo ? (
            <Image resizeMode='cover' source={{ uri: photo.uri }} style={styles.photoImage} />
          ) : (
            <>
              <Text style={styles.photoTitle}>Take or choose a photo</Text>
              <Text style={styles.photoHint}>
                Shrunk to about {PHOTO_WIDTH} px before it's shared
              </Text>
            </>
          )}
        </Pressable>
        {photoError && <Text style={styles.error}>{photoError}</Text>}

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
          {!custom && (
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
          )}
        </View>

        {custom && (
          <View style={styles.statsBlock}>
            <Text style={styles.label}>Stats</Text>
            <View style={styles.statsRow}>
              {fields.map(({ id, name: statName }) => {
                const isOverall = id === OVERALL_ID
                const text = statValues[id] ?? ''
                return (
                  <View key={id} style={styles.statField}>
                    <Text numberOfLines={1} style={[styles.statLabel, isOverall && styles.gold]}>
                      {statName}
                    </Text>
                    <TextInput
                      accessibilityLabel={statName}
                      editable={!saving}
                      keyboardType='number-pad'
                      maxLength={4}
                      onChangeText={(next) =>
                        setStatValues((current) => ({
                          ...current,
                          [id]: next.replace(/[^0-9]/g, '')
                        }))
                      }
                      placeholder='0'
                      placeholderTextColor={theme.colors.textMuted}
                      style={[
                        styles.input(text.length === 0),
                        styles.statInput,
                        isOverall && styles.overallInput
                      ]}
                      value={text}
                    />
                  </View>
                )
              })}
            </View>
            <Text style={styles.hint}>
              Any of these can be played. Each round, the leading player picks which stat to
              compare.
            </Text>
          </View>
        )}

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
    height: 170,
    overflow: 'hidden',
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
  photoImage: {
    ...StyleSheet.absoluteFillObject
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
  statsBlock: {
    gap: 6
  },
  statsRow: {
    flexDirection: 'row',
    gap: 6
  },
  statField: {
    flex: 1,
    gap: 4
  },
  statLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold
  },
  gold: {
    color: theme.colors.points
  },
  statInput: {
    paddingHorizontal: 4,
    color: theme.colors.text,
    fontWeight: theme.fontWeights.bold,
    textAlign: 'center'
  },
  overallInput: {
    borderColor: theme.colors.points,
    color: theme.colors.points
  },
  hint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs
  },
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
