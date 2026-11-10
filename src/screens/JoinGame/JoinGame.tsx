import { useNavigation } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, Text, TextInput } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { CompromisedCard } from '@/components/CompromisedCard'
import { ConfirmCodeCard } from '@/components/ConfirmCodeCard'
import { useLeaveGame } from '@/hooks/useLeaveGame'
import { useWorker } from '@/hooks/useWorker'
import { GamesRoutes, NewGameRoutes, RootRoutes, TabRoutes } from '@/navigation/routes'
import { RootStackParamList } from '@/navigation/types/navigation'
import { isDeckLocked } from '@/utils/deck'
import { toPlayState } from '@/utils/play'

function getWaitingMessage(joinedAsPlayer: boolean, wasPlayer: boolean, hostName: string) {
  if (joinedAsPlayer) return `Waiting for ${hostName} to check the code…`
  if (wasPlayer) return `The code was not confirmed by ${hostName}`
  return 'Connecting to the host…'
}

export function JoinGame() {
  const { theme } = useUnistyles()
  const { send, games, joining, error } = useWorker()
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>()
  const [invite, setInvite] = useState('')
  const [playerName, setPlayerName] = useState('')
  const [attempted, setAttempted] = useState(false)
  // Ids known when a join starts, so the game that appears afterwards is the joined one
  const knownIds = useRef<Set<string> | null>(null)
  const [joinedId, setJoinedId] = useState<string | null>(null)

  const joined = games.find(({ id }) => id === joinedId)
  const self = joined?.players.find(({ writerKey }) => writerKey === joined.writerKey)
  const locked = !!joined && isDeckLocked(joined.entries)
  const bothConfirmed = !!self?.confirmed && self.peerConfirmed
  const hostName = (joined && toPlayState(joined).opponent) ?? 'the host'

  // The host's "They don't" removes this player from the writers list
  const seenSelf = useRef(false)
  useEffect(() => {
    if (self) seenSelf.current = true
  }, [self])

  useEffect(() => {
    if (!knownIds.current) return
    const appeared = games.find(({ id }) => !knownIds.current?.has(id))
    if (!appeared) return
    knownIds.current = null
    setJoinedId(appeared.id)
  }, [games])

  useEffect(() => {
    if (!joinedId || !bothConfirmed) return
    if (locked) {
      navigation.navigate(RootRoutes.TABS, {
        screen: TabRoutes.HOME,
        params: { screen: GamesRoutes.PLAY, params: { gameId: joinedId }, initial: false }
      })
      return
    }
    navigation.navigate(RootRoutes.TABS, {
      screen: TabRoutes.NEW_GAME,
      // The invited player adds cards to the shared deck before playing
      params: { screen: NewGameRoutes.CREATE_CARDS, params: { gameId: joinedId } }
    })
  }, [joinedId, locked, bothConfirmed, navigation])

  const { leave, leaving, leaveError } = useLeaveGame(() =>
    navigation.navigate(RootRoutes.TABS, {
      screen: TabRoutes.HOME,
      params: { screen: GamesRoutes.HOME }
    })
  )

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

        {joinedId ? (
          joined?.compromised ? (
            <CompromisedCard error={leaveError} leaving={leaving} onLeave={() => leave(joinedId)} />
          ) : self && !self.confirmed ? (
            <>
              <ConfirmCodeCard
                code={self.code}
                name={hostName}
                onMatch={() =>
                  send({ type: 'confirmPlayer', gameId: joinedId, writerKey: self.writerKey })
                }
                onMismatch={() =>
                  send({ type: 'rejectPlayer', gameId: joinedId, writerKey: self.writerKey })
                }
                subtitle='Name chosen by them, not verified'
                title='Check the code with the host'
              />
              {error?.action === 'confirmPlayer' && (
                <Text style={styles.error}>{error.message}</Text>
              )}
            </>
          ) : (
            <Text style={styles.waiting}>
              {getWaitingMessage(!!self, seenSelf.current, hostName)}
            </Text>
          )
        ) : (
          <>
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

            {attempted && error?.action === 'join' && (
              <Text style={styles.error}>{error.message}</Text>
            )}

            <Pressable
              disabled={!canJoin}
              onPress={join}
              style={({ pressed }) => styles.button(pressed, canJoin)}
            >
              <Text style={styles.buttonText}>{joining ? 'Joining…' : 'Join game'}</Text>
            </Pressable>
          </>
        )}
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
  waiting: {
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md
  },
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
