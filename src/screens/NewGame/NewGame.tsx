import { StackNavigationProp } from '@react-navigation/stack'
import { useNavigation } from '@react-navigation/native'
import { useState } from 'react'
import { Pressable, ScrollView, Text, TextInput } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { DeckPicker } from '@/components/DeckPicker'
import { ScreenBackground } from '@/components/ScreenBackground'
import { useWorker } from '@/hooks/useWorker'
import type { SavedDeck } from '@/hooks/useWorker'
import { NewGameRoutes } from '@/navigation/routes'
import { NewGameStackParamList } from '@/navigation/types/navigation'
import { createRef } from '@/utils/ref'
import type { StatDef } from '@/utils/stats'

import { DeckField } from './DeckField'
import { StatsEditor } from './StatsEditor'

const GAME_NAME_PLACEHOLDER = 'Choose your game name'
const PLAYER_NAME_PLACEHOLDER = 'Pick your name on the game'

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
    <ScreenBackground diagonal style={styles.container}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps='handled'
      >
        <Text style={styles.title}>What are you playing with?</Text>

        <DeckField
          deck={deck}
          hasDecks={templates.length > 0}
          onPress={() => setPickerOpen(true)}
          ready={ready}
        />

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
        ) : (
          <StatsEditor onChange={setStats} stats={stats} />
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
    </ScreenBackground>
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
  helper: {
    color: theme.colors.textMuted,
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
