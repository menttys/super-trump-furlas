import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useNavigation } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, Image, Platform, Pressable, Text, TextInput, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { GAME_CARD_HEIGHT, GameCard } from '@/components/GameCard'
import { useWorker, type WorkerGame } from '@/hooks/useWorker'
import { GamesRoutes } from '@/navigation/routes'
import { GamesStackParamList } from '@/navigation/types/navigation'
import { toGameCard } from '@/utils/gameCard'

import { version } from '../../../package.json'

export function Home() {
  const { theme } = useUnistyles()
  const { update, send, games, joining: joiningGame, error } = useWorker()
  const { status } = update
  const applying = status === 'applying' || status === 'applied'
  const [joining, setJoining] = useState(false)
  const [inviteInput, setInviteInput] = useState('')
  const navigation = useNavigation<StackNavigationProp<GamesStackParamList, GamesRoutes.HOME>>()
  // Ids known when a join starts, so the game that appears afterwards is the joined one
  const knownIds = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!knownIds.current) return
    const joined = games.find(({ id }) => !knownIds.current?.has(id))
    if (!joined) return
    knownIds.current = null
    navigation.navigate(GamesRoutes.PLAY, { gameId: joined.id })
  }, [games, navigation])

  // The worker lists games in the order they were created or joined here, so reverse for newest first
  const orderedGames = useMemo(() => [...games].reverse(), [games])

  const keyExtractor = useCallback(({ id }: WorkerGame) => id, [])

  const getItemLayout = useCallback(
    (_: ArrayLike<WorkerGame> | null | undefined, index: number) => ({
      length: GAME_CARD_HEIGHT,
      offset: (GAME_CARD_HEIGHT + theme.spacing.xs) * index,
      index
    }),
    [theme.spacing.xs]
  )

  useEffect(() => {
    if (error?.action === 'join') knownIds.current = null
  }, [error])

  const updateMessage =
    status === 'updating'
      ? 'Updating...'
      : status === 'updated' || applying
        ? 'Update ready!'
        : status === 'incompatible'
          ? `Update available on the ${Platform.OS === 'ios' ? 'App Store' : 'Play Store'}`
          : status === 'failed'
            ? update.message || 'Update failed'
            : null

  const join = () => {
    const trimmed = inviteInput.trim()
    if (!trimmed) return
    knownIds.current = new Set(games.map(({ id }) => id))
    send({ type: 'join', invite: trimmed })
    setInviteInput('')
    setJoining(false)
  }

  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={styles.container}
    >
      <View style={styles.header}>
        <Image source={require('../../../assets/png/illustrations/logo.png')} style={styles.logo} />
        <Text style={styles.title}>Super Trunfo</Text>
        <Text style={styles.subtitle}>
          Make a deck from your own photos, pick a card, and reveal together. Phone to phone, with
          no server and no account.
        </Text>

        {updateMessage && (
          <View style={styles.updateRow}>
            <Text style={styles.updateText}>{updateMessage}</Text>
            {(status === 'updated' || applying) && (
              <Pressable
                disabled={applying}
                onPress={() => send({ type: 'applyUpdate' })}
                style={({ pressed }) => styles.updateButton(pressed || applying)}
              >
                <Text style={styles.updateButtonText}>
                  {applying ? 'Updating...' : 'Apply update'}
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {joining ? (
          <View style={styles.joinRow}>
            <TextInput
              autoCapitalize='none'
              autoCorrect={false}
              autoFocus
              onChangeText={setInviteInput}
              onSubmitEditing={join}
              placeholder='Paste invite'
              placeholderTextColor={theme.colors.textMuted}
              style={styles.input}
              value={inviteInput}
            />
            <Pressable onPress={join} style={({ pressed }) => styles.joinButton(pressed)}>
              <Text style={styles.joinButtonText}>Join</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => setJoining(true)} style={styles.inviteButton}>
            <Text style={styles.inviteButtonText}>Join with an invite</Text>
          </Pressable>
        )}

        {joiningGame && <Text style={styles.joinStatus}>Joining game…</Text>}
        {error?.action === 'join' && <Text style={styles.joinError}>{error.message}</Text>}

        <Text style={styles.sectionTitle}>YOUR GAMES</Text>
      </View>
      <FlatList
        contentContainerStyle={styles.list}
        data={orderedGames}
        keyboardShouldPersistTaps='handled'
        getItemLayout={getItemLayout}
        keyExtractor={keyExtractor}
        ListFooterComponent={<Text style={styles.version}>v{version}</Text>}
        renderItem={({ item }) => (
          <GameCard
            game={toGameCard(item)}
            onPress={() => navigation.navigate(GamesRoutes.PLAY, { gameId: item.id })}
          />
        )}
      />
      <StatusBar style='light' />
    </LinearGradient>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1
  },
  header: {
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    paddingTop: rt.insets.top + theme.spacing.xl
  },
  logo: {
    width: 64,
    height: 64,
    resizeMode: 'contain'
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xl
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm,
    lineHeight: 20
  },
  updateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.primarySoft
  },
  updateText: {
    flex: 1,
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm
  },
  updateButton: (active: boolean) => ({
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.sm,
    backgroundColor: active ? theme.colors.primaryActive : theme.colors.primary
  }),
  updateButtonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  inviteButton: {
    height: theme.sizes.button,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface
  },
  inviteButtonText: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  joinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs
  },
  input: {
    flex: 1,
    height: theme.sizes.button,
    paddingHorizontal: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.input,
    color: theme.colors.text,
    fontSize: theme.fontSizes.md
  },
  joinButton: (pressed: boolean) => ({
    height: theme.sizes.button,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.lg,
    backgroundColor: pressed ? theme.colors.primaryActive : theme.colors.primary
  }),
  joinButtonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  joinStatus: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  joinError: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.sm
  },
  sectionTitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold,
    letterSpacing: 1
  },
  list: {
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.md
  },
  version: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    textAlign: 'center'
  }
}))
