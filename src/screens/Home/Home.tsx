import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { Game, GameCard } from '@/components/GameCard'
import { useGames } from '@/hooks/useGames'
import { useWorker } from '@/hooks/useWorker'

import { version } from '../../../package.json'

// Mocked until games are persisted
const GAMES: Game[] = [
  {
    id: '1',
    name: 'Five-a-side legends',
    opponent: 'Álex',
    detail: 'Round 4 of 5 · Overall',
    score: '2–1',
    badge: 'yourTurn'
  },
  {
    id: '2',
    name: 'Classic cars',
    opponent: 'Marta',
    detail: 'Building deck · Horsepower',
    score: '6/10',
    badge: 'offline'
  },
  {
    id: '3',
    name: 'Street food',
    opponent: 'Diego',
    detail: 'Finished · Spiciness',
    score: '3–2',
    badge: 'none'
  }
]

export function Home() {
  const { theme } = useUnistyles()
  const { update, send } = useWorker()
  const { games } = useGames()
  const { status } = update
  const applying = status === 'applying' || status === 'applied'
  const [joining, setJoining] = useState(false)
  const [inviteInput, setInviteInput] = useState('')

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
    send({ type: 'pair', invite: trimmed })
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
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps='handled'
      >
        <Text style={styles.title}>Sealed Trumps</Text>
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

        <Text style={styles.sectionTitle}>YOUR GAMES</Text>
        <View style={styles.list}>
          {[...games, ...GAMES].map((game) => (
            <GameCard game={game} key={game.id} />
          ))}
        </View>

        <Text style={styles.version}>v{version}</Text>
      </ScrollView>
      <StatusBar style='light' />
    </LinearGradient>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1
  },
  content: {
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    paddingTop: rt.insets.top + theme.spacing.xl
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.bold
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    lineHeight: 24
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
  sectionTitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold,
    letterSpacing: 1
  },
  list: {
    gap: theme.spacing.xs
  },
  version: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    textAlign: 'center'
  }
}))
