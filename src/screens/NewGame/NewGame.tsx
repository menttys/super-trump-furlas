import { StackNavigationProp } from '@react-navigation/stack'
import { useNavigation } from '@react-navigation/native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { Pressable, ScrollView, Text, TextInput } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { useWorker } from '@/hooks/useWorker'
import { NewGameRoutes } from '@/navigation/routes'
import { NewGameStackParamList } from '@/navigation/types/navigation'

const GAME_NAME_PLACEHOLDER = 'Choose your game name'
const PLAYER_NAME_PLACEHOLDER = 'Pick your name on the game'

export function NewGame() {
  const { theme } = useUnistyles()
  const navigation =
    useNavigation<StackNavigationProp<NewGameStackParamList, NewGameRoutes.NEW_GAME_FORM>>()
  const { send } = useWorker()
  const [gameName, setGameName] = useState('')
  const [playerName, setPlayerName] = useState('')

  const canCreate = gameName.trim().length > 0 && playerName.trim().length > 0

  const create = () => {
    if (!canCreate) return
    const ref = `${Date.now()}`
    send({ type: 'createGame', ref, name: gameName.trim(), playerName: playerName.trim() })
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

        <Text style={styles.label}>Game name</Text>
        <TextInput
          onChangeText={setGameName}
          placeholder={GAME_NAME_PLACEHOLDER}
          placeholderTextColor={theme.colors.textMuted}
          style={styles.input(gameName.length === 0)}
          value={gameName}
        />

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
