import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { useWorker } from '@/hooks/useWorker'

function Button({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => styles.button(pressed)}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  )
}

// Temporary screen for testing the worker messages across two simulators
export function NewGame() {
  const { theme } = useUnistyles()
  const { session, entries, invite, error, send } = useWorker()
  const [inviteInput, setInviteInput] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (invite) console.log('[NewGame] invite:', invite.invite)
  }, [invite])

  const join = () => {
    const trimmed = inviteInput.trim()
    if (trimmed) send({ type: 'pair', invite: trimmed })
  }

  const sendMessage = () => {
    if (!message) return
    send({ type: 'add', key: `test/${Date.now()}`, value: message })
    setMessage('')
  }

  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps='handled'
      style={styles.container}
    >
      <Text style={styles.text}>Status: {session.status}</Text>
      {session.status === 'open' && (
        <Text style={styles.text}>
          Key: {session.key.slice(0, 8)} · Writable: {session.writable ? 'yes' : 'no'}
        </Text>
      )}
      {error && (
        <Text selectable style={styles.error}>
          Error ({error.action}): {error.message}
        </Text>
      )}

      <View style={styles.row}>
        <Button label='Host' onPress={() => send({ type: 'host' })} />
        <Button label='Create invite' onPress={() => send({ type: 'createInvite' })} />
      </View>
      {invite && (
        <Text selectable style={styles.invite}>
          {invite.invite}
        </Text>
      )}

      <View style={styles.row}>
        <TextInput
          autoCapitalize='none'
          autoCorrect={false}
          onChangeText={setInviteInput}
          placeholder='Invite'
          placeholderTextColor={theme.colors.textMuted}
          style={styles.input}
          value={inviteInput}
        />
        <Button label='Join' onPress={join} />
      </View>

      <View style={styles.row}>
        <TextInput
          onChangeText={setMessage}
          placeholder='Message'
          placeholderTextColor={theme.colors.textMuted}
          style={styles.input}
          value={message}
        />
        <Button label='Send' onPress={sendMessage} />
      </View>

      <Text style={styles.text}>Entries: {entries.length}</Text>
      {entries.map((entry) => (
        <View key={entry.key} style={styles.entry}>
          <Text selectable style={styles.entryKey}>
            {entry.key}
          </Text>
          <Text selectable style={styles.text}>
            {entry.value}
          </Text>
        </View>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.gradientEnd
  },
  content: {
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    paddingTop: rt.insets.top + theme.spacing.md
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs
  },
  text: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md
  },
  error: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.sm
  },
  invite: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.xs
  },
  input: {
    flex: 1,
    height: theme.sizes.touchTarget,
    paddingHorizontal: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.input,
    color: theme.colors.text,
    fontSize: theme.fontSizes.md
  },
  button: (pressed: boolean) => ({
    justifyContent: 'center',
    height: theme.sizes.touchTarget,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.sm,
    backgroundColor: pressed ? theme.colors.primaryActive : theme.colors.primary
  }),
  buttonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  entry: {
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.surface
  },
  entryKey: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs
  }
}))
