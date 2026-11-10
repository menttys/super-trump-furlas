import { Pressable, Text } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { CompromisedCard } from '@/components/CompromisedCard'
import { ConfirmCodeCard } from '@/components/ConfirmCodeCard'
import type { WorkerPlayer } from '@/hooks/useWorker'
import { primaryButtonBackground } from '@/styles/button'

type Props = {
  // A failed add/remove from the worker
  error?: string
  compromised: boolean
  leaving: boolean
  leaveError?: string
  onLeave: () => void
  // The host's code a guest still has to check
  hostCheck?: WorkerPlayer
  onConfirmHost: () => void
  onRejectHost: () => void
  opponentName: string
  writable: boolean
  hasSelection: boolean
  locked: boolean
  confirmed: boolean
  waitingForOpponent: boolean
  waitingForLead: boolean
  leadsWithStat: boolean
  readyLabel: string
  onReady: () => void
  onUnselect: () => void
}

// Errors, safety checks and the Ready / Change pick button under the hand
export function PlayActions(props: Props) {
  const { error, compromised, leaving, leaveError, onLeave } = props
  const { hostCheck, onConfirmHost, onRejectHost, opponentName } = props
  const { writable, hasSelection, locked, confirmed, waitingForOpponent, waitingForLead } = props
  const { leadsWithStat, readyLabel, onReady, onUnselect } = props
  const readyActive = hasSelection && !locked && !confirmed

  return (
    <>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {compromised ? (
        <CompromisedCard error={leaveError} leaving={leaving} onLeave={onLeave} />
      ) : hostCheck ? (
        <ConfirmCodeCard
          code={hostCheck.code}
          name={opponentName}
          onMatch={onConfirmHost}
          onMismatch={onRejectHost}
          subtitle='Name chosen by them, not verified'
          title={`Playing with ${opponentName}`}
        />
      ) : null}

      {!writable ? (
        <Text style={styles.muted}>Viewer · you can only watch this game</Text>
      ) : confirmed && waitingForOpponent ? (
        <Pressable onPress={onUnselect} style={styles.secondary}>
          <Text style={styles.secondaryText}>
            Waiting for {opponentName} · {leadsWithStat ? 'Change stat or card' : 'Change pick'}
          </Text>
        </Pressable>
      ) : (
        <Pressable
          disabled={!hasSelection || locked || confirmed || waitingForLead}
          onPress={onReady}
          style={({ pressed }) => styles.button(pressed, readyActive)}
        >
          <Text style={styles.buttonText(readyActive)}>{readyLabel}</Text>
        </Pressable>
      )}
    </>
  )
}

const styles = StyleSheet.create((theme) => ({
  muted: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  error: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.sm
  },
  button: (pressed: boolean, enabled: boolean) => ({
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    marginTop: theme.spacing.xs,
    borderRadius: theme.radii.lg,
    backgroundColor: primaryButtonBackground(enabled, pressed)
  }),
  buttonText: (enabled: boolean) => ({
    color: enabled ? theme.colors.onPrimary : theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  }),
  secondary: {
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    marginTop: theme.spacing.xs,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.lg
  },
  secondaryText: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  }
}))
