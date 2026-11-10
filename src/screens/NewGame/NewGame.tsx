import { StackNavigationProp } from '@react-navigation/stack'
import { useNavigation } from '@react-navigation/native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { CardPhoto } from '@/components/CardPhoto'
import { DeckPicker } from '@/components/DeckPicker'
import { Skeleton, SkeletonGroup } from '@/components/Skeleton'
import { useWorker } from '@/hooks/useWorker'
import type { SavedDeck } from '@/hooks/useWorker'
import { NewGameRoutes } from '@/navigation/routes'
import { NewGameStackParamList } from '@/navigation/types/navigation'
import { statAbbreviations } from '@/utils/deckPicker'
import { createRef } from '@/utils/ref'
import { MAX_STATS, MAX_STAT_NAME, statId, validateStatName } from '@/utils/stats'
import type { StatDef } from '@/utils/stats'

const GAME_NAME_PLACEHOLDER = 'Choose your game name'
const PLAYER_NAME_PLACEHOLDER = 'Pick your name on the game'
const STAT_PLACEHOLDER = 'New stat, e.g. Passing'

export function NewGame() {
  const { theme } = useUnistyles()
  const navigation =
    useNavigation<StackNavigationProp<NewGameStackParamList, NewGameRoutes.NEW_GAME_FORM>>()
  const { send, templates, ready } = useWorker()
  const [deckId, setDeckId] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [gameName, setGameName] = useState('')
  const [playerName, setPlayerName] = useState('')
  const [stats, setStats] = useState<StatDef[]>([])
  const [draft, setDraft] = useState('')
  const [statError, setStatError] = useState<string | null>(null)

  const deck = templates.find(({ id }) => id === deckId)
  const canCreate =
    gameName.trim().length > 0 && playerName.trim().length > 0 && (!!deck || stats.length > 0)

  // A saved deck brings its name and stats along; "New deck" (null) goes back to a blank game
  const pickDeck = (picked: SavedDeck | null) => {
    setPickerOpen(false)
    if (!picked) {
      if (deck) {
        setGameName('')
        setStats([])
      }
      setDeckId(null)
      return
    }
    setDeckId(picked.id)
    setGameName(picked.name)
    setStats(picked.stats ?? [])
  }

  const deleteDeck = ({ id }: SavedDeck) => {
    if (id === deckId) setDeckId(null)
    send({ type: 'deleteTemplate', templateId: id, ref: createRef() })
  }

  const addStat = () => {
    const error = validateStatName(draft, stats)
    setStatError(error)
    if (error) return
    setStats((current) => [
      ...current,
      { id: statId(draft, current), name: draft.trim(), lowerWins: false }
    ])
    setDraft('')
  }

  const renameStat = (id: string, name: string) => {
    setStats((current) => current.map((stat) => (stat.id === id ? { ...stat, name } : stat)))
  }

  const toggleStat = (id: string) => {
    setStats((current) =>
      current.map((stat) => (stat.id === id ? { ...stat, lowerWins: !stat.lowerWins } : stat))
    )
  }

  const removeStat = (id: string) => setStats((current) => current.filter((s) => s.id !== id))

  const create = () => {
    if (!canCreate) return
    const ref = createRef()
    send({
      type: 'createGame',
      ref,
      name: gameName.trim(),
      playerName: playerName.trim(),
      stats: stats.map((stat) => ({ ...stat, name: stat.name.trim() })),
      ...(deck ? { templateId: deck.id } : {})
    })
    navigation.navigate(NewGameRoutes.INVITE, {
      gameName: gameName.trim(),
      playerName: playerName.trim(),
      ref
    })
  }

  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={styles.container}
    >
      <StatusBar style='light' />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps='handled'
      >
        <Text style={styles.title}>What are you playing with?</Text>

        {/* Saved decks only arrive once every game has opened, so hold the Deck field's place until then */}
        {!ready && (
          <SkeletonGroup>
            <Text style={styles.label}>Deck</Text>
            <View accessibilityLabel='Loading saved decks' style={styles.deckField}>
              <Skeleton
                height={theme.sizes.touchTarget}
                radius={theme.radii.sm}
                width={theme.sizes.touchTarget}
              />
              <View style={styles.deckSkeletonText}>
                <Skeleton height={14} width='50%' />
                <Skeleton height={10} width='70%' />
              </View>
              <Skeleton height={14} width={52} />
            </View>
          </SkeletonGroup>
        )}

        {ready && templates.length > 0 && (
          <>
            <Text style={styles.label}>Deck</Text>
            <Pressable
              accessibilityHint='Opens the deck picker'
              accessibilityRole='button'
              onPress={() => setPickerOpen(true)}
              style={styles.deckField}
            >
              <View style={styles.deckThumb}>
                {deck ? (
                  <CardPhoto icon={false} style={styles.deckThumbPhoto} />
                ) : (
                  <Text style={styles.deckThumbIcon}>⊕</Text>
                )}
              </View>
              <View style={styles.deckText}>
                <Text numberOfLines={1} style={styles.deckName}>
                  {deck ? deck.name : 'New deck'}
                </Text>
                <Text numberOfLines={1} style={styles.helper}>
                  {deck
                    ? `${deck.count} cards · ${statAbbreviations(deck.stats)}`
                    : 'Create your own stats'}
                </Text>
              </View>
              <Text style={styles.deckChange}>Change</Text>
            </Pressable>
          </>
        )}

        <Text style={styles.label}>Game name</Text>
        <TextInput
          onChangeText={setGameName}
          placeholder={GAME_NAME_PLACEHOLDER}
          placeholderTextColor={theme.colors.textMuted}
          style={styles.input(gameName.length === 0)}
          value={gameName}
        />

        {deck ? (
          <Text style={styles.helper}>
            Stats and {deck.count} cards come from “{deck.name}”. Your opponent joins with these
            cards and doesn't add any.
          </Text>
        ) : null}
        {!deck && (
          <>
            <View style={styles.statsHeader}>
              <Text style={styles.label}>Card stats</Text>
              <Text style={styles.counter}>
                {stats.length} of {MAX_STATS} + Overall
              </Text>
            </View>
            <Text style={styles.helper}>
              Type a name and tap Add, up to four stats. Each round, the leading player picks one to
              play.
            </Text>
            <View style={styles.statsBox}>
              {stats.map((stat, index) => (
                <View key={stat.id} style={styles.statRow}>
                  <Text style={styles.badge}>{index + 1}</Text>
                  <TextInput
                    maxLength={MAX_STAT_NAME}
                    onChangeText={(text) => renameStat(stat.id, text)}
                    style={styles.statName}
                    value={stat.name}
                  />
                  <Pressable onPress={() => toggleStat(stat.id)} style={styles.pill}>
                    <Text style={styles.pillText}>
                      {stat.lowerWins ? '↓ Lower wins' : '↑ Higher wins'}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel={`Remove ${stat.name}`}
                    onPress={() => removeStat(stat.id)}
                    style={styles.remove}
                  >
                    <Text style={styles.removeText}>✕</Text>
                  </Pressable>
                </View>
              ))}
              {stats.length < MAX_STATS && (
                <View style={styles.addBox}>
                  <View style={styles.addRow}>
                    <TextInput
                      maxLength={MAX_STAT_NAME}
                      onChangeText={(text) => {
                        setDraft(text)
                        setStatError(null)
                      }}
                      onSubmitEditing={addStat}
                      placeholder={STAT_PLACEHOLDER}
                      placeholderTextColor={theme.colors.textMuted}
                      returnKeyType='done'
                      style={styles.addInput}
                      value={draft}
                    />
                    <Pressable
                      disabled={draft.trim().length === 0}
                      onPress={addStat}
                      style={styles.addButton(draft.trim().length > 0)}
                    >
                      <Text style={styles.addButtonText}>+ Add</Text>
                    </Pressable>
                  </View>
                  {statError && <Text style={styles.error}>{statError}</Text>}
                  <Text style={styles.helper}>{MAX_STATS - stats.length} more can be added</Text>
                </View>
              )}
              <View style={styles.overall}>
                <Text style={styles.overallCheck}>✓</Text>
                <View style={styles.overallText}>
                  <Text style={styles.overallTitle}>Overall</Text>
                  <Text style={styles.overallSub}>Always on every card · can be played too</Text>
                </View>
              </View>
            </View>
          </>
        )}

        <Text style={styles.label}>Your name in this game</Text>
        <TextInput
          onChangeText={setPlayerName}
          placeholder={PLAYER_NAME_PLACEHOLDER}
          placeholderTextColor={theme.colors.textMuted}
          style={styles.input(playerName.length === 0)}
          value={playerName}
        />

        <Pressable
          disabled={!canCreate}
          onPress={create}
          style={({ pressed }) => styles.button(pressed, canCreate)}
        >
          <Text style={styles.buttonText}>Create game & invite</Text>
        </Pressable>
      </ScrollView>
      <DeckPicker
        decks={templates}
        onClose={() => setPickerOpen(false)}
        onDelete={deleteDeck}
        onPick={pickDeck}
        selectedId={deckId}
        visible={pickerOpen}
      />
    </LinearGradient>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1
  },
  content: {
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    paddingTop: rt.insets.top + theme.spacing.lg,
    paddingBottom: theme.sizes.tabBar + theme.spacing.md
  },
  title: {
    marginBottom: theme.spacing.md,
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold
  },
  deckField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.xs,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface
  },
  deckThumb: {
    width: theme.sizes.touchTarget,
    height: theme.sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.placeholder
  },
  deckThumbPhoto: {
    width: '100%',
    height: '100%',
    backgroundColor: theme.colors.deckTints[0]
  },
  deckThumbIcon: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.lg
  },
  deckText: {
    flex: 1
  },
  deckSkeletonText: {
    flex: 1,
    gap: theme.spacing.xs
  },
  deckName: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  deckChange: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  },
  statsHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between'
  },
  counter: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  helper: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs
  },
  error: {
    color: theme.colors.loss,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold
  },
  statsBox: {
    overflow: 'hidden',
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surface
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    padding: theme.spacing.xs,
    borderBottomWidth: theme.borderWidths.sm,
    borderBottomColor: theme.colors.border
  },
  badge: {
    width: 28,
    height: 28,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surfaceRaised,
    color: theme.colors.text,
    fontWeight: theme.fontWeights.semibold,
    lineHeight: 28,
    textAlign: 'center'
  },
  statName: {
    flex: 1,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  pill: {
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: 6,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.pill
  },
  pillText: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold
  },
  remove: {
    width: theme.sizes.touchTarget,
    height: theme.sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center'
  },
  removeText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md
  },
  addBox: {
    gap: 6,
    padding: theme.spacing.xs
  },
  addRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs
  },
  addInput: {
    flex: 1,
    height: theme.sizes.touchTarget,
    paddingHorizontal: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderStyle: 'dashed',
    borderColor: theme.colors.primary,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.input,
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm
  },
  addButton: (enabled: boolean) => ({
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.lg,
    backgroundColor: enabled ? theme.colors.primary : theme.colors.surfaceRaised
  }),
  addButtonText: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  },
  overall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    padding: theme.spacing.xs,
    backgroundColor: 'rgba(245, 196, 81, 0.10)'
  },
  overallCheck: {
    width: 28,
    height: 28,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.points,
    color: theme.colors.onPoints,
    fontWeight: theme.fontWeights.bold,
    lineHeight: 28,
    textAlign: 'center'
  },
  overallText: {
    flex: 1
  },
  overallTitle: {
    color: theme.colors.points,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  overallSub: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.xs
  },
  label: {
    marginTop: theme.spacing.xs,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  input: (isEmpty: boolean) => ({
    height: theme.sizes.input,
    paddingHorizontal: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: isEmpty ? theme.fontSizes.sm : theme.fontSizes.md
  }),
  button: (pressed: boolean, enabled: boolean) => ({
    marginTop: theme.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderRadius: theme.radii.lg,
    backgroundColor: pressed ? theme.colors.primaryActive : theme.colors.primary,
    opacity: enabled ? 1 : 0.5
  }),
  buttonText: {
    color: theme.colors.onPrimary,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  }
}))
