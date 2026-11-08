import { Alert, Pressable, Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

export function CompromisedCard({
  onLeave,
  leaving = false,
  error
}: {
  onLeave: () => void
  leaving?: boolean
  error?: string
}) {
  const confirmLeave = () =>
    Alert.alert('Leave and delete this game?', 'Its data is removed from this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave and delete', style: 'destructive', onPress: onLeave }
    ])

  return (
    <View style={styles.card}>
      <Text style={styles.title}>This game is compromised, start a new one</Text>
      <Text style={styles.detail}>
        The codes didn’t match, so someone else may be in this game. Leave it and delete its vault
        from this device.
      </Text>
      {error && <Text style={styles.error}>Could not leave this game: {error}</Text>}
      <Pressable
        disabled={leaving}
        onPress={confirmLeave}
        style={({ pressed }) => styles.button(pressed || leaving)}
      >
        <Text style={styles.buttonText}>{leaving ? 'Leaving…' : 'Leave and delete'}</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  card: {
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.lossBorder,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.lossSoft
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  detail: {
    color: theme.colors.textSecondary,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm
  },
  error: {
    color: theme.colors.loss,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  button: (pressed: boolean) => ({
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    marginTop: theme.spacing.xs,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.loss,
    opacity: pressed ? 0.8 : 1
  }),
  buttonText: {
    color: theme.colors.onResult,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  }
}))
