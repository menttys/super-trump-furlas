import { useNavigation } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, Text, TextInput } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { useWorker } from '@/hooks/useWorker'
import { GamesRoutes, RootRoutes, TabRoutes } from '@/navigation/routes'
import { RootStackParamList } from '@/navigation/types/navigation'

export function JoinGame() {
  const { theme } = useUnistyles()
  const { send, games, joining, error } = useWorker()
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>()
  const [invite, setInvite] = useState('')
  const [playerName, setPlayerName] = useState('')
  const [attempted, setAttempted] = useState(false)
  // Ids known when a join starts, so the game that appears afterwards is the joined one
  const knownIds = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!knownIds.current) return
    const joined = games.find(({ id }) => !knownIds.current?.has(id))
    if (!joined) return
    knownIds.current = null
    navigation.navigate(RootRoutes.TABS, {
      screen: TabRoutes.HOME,
      // initial: false keeps Home under Play, so finishing the game can return to it
      params: { screen: GamesRoutes.PLAY, params: { gameId: joined.id }, initial: false }
    })
  }, [games, navigation])

  useEffect(() => {
    if (error?.action === 'join') knownIds.current = null
  }, [error])

  const canJoin = invite.trim().length > 0 && playerName.trim().length > 0 && !joining

  const join = () => {
    if (!canJoin) return
    knownIds.current = new Set(games.map(({ id }) => id))
    setAttempted(true)
    send({ type: 'join', invite: invite.trim(), playerName: playerName.trim() })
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
        <Pressable onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.title}>Join a game</Text>

        <Text style={styles.label}>Invite link</Text>
        <TextInput
          autoCapitalize='none'
          autoCorrect={false}
          onChangeText={setInvite}
          placeholder='Paste invite'
          placeholderTextColor={theme.colors.textMuted}
          style={styles.input(invite.length === 0)}
          value={invite}
        />

        <Text style={styles.label}>Your name in this game</Text>
        <TextInput
          onChangeText={setPlayerName}
          onSubmitEditing={join}
          placeholder='Your name'
          placeholderTextColor={theme.colors.textMuted}
          style={styles.input(playerName.length === 0)}
          value={playerName}
        />

        {attempted && error?.action === 'join' && <Text style={styles.error}>{error.message}</Text>}

        <Pressable
          disabled={!canJoin}
          onPress={join}
          style={({ pressed }) => styles.button(pressed, canJoin)}
        >
          <Text style={styles.buttonText}>{joining ? 'Joining…' : 'Join game'}</Text>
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
    paddingBottom: rt.insets.bottom + theme.spacing.md
  },
  back: {
    alignSelf: 'flex-start',
    paddingVertical: theme.spacing.xs
  },
  backText: {
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md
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
    // Smaller size only while the placeholder is showing
    fontSize: isEmpty ? theme.fontSizes.sm : theme.fontSizes.md
  }),
  error: {
    color: theme.colors.primary,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm
  },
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
