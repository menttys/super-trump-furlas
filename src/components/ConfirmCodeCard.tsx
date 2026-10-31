import { Pressable, Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

export function ConfirmCodeCard({
  name,
  code,
  title = `${name} joined`,
  subtitle = 'Name chosen by them, not verified',
  onMatch,
  onMismatch
}: {
  name: string
  code: string
  title?: string
  subtitle?: string
  onMatch: () => void
  onMismatch: () => void
}) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.headerText}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
      </View>
      <Text style={styles.prompt}>Check that {name} sees the same code:</Text>
      <Text accessibilityLabel={`Code ${code}`} style={styles.code}>
        {code}
      </Text>
      <View style={styles.row}>
        <Pressable onPress={onMatch} style={({ pressed }) => styles.match(pressed)}>
          <Text style={styles.matchText}>Codes match</Text>
        </Pressable>
        <Pressable onPress={onMismatch} style={styles.mismatch}>
          <Text style={styles.mismatchText}>They don’t</Text>
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  card: {
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.opponent,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surface
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm
  },
  headerText: {
    flex: 1
  },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    width: theme.sizes.button,
    height: theme.sizes.button,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surfaceRaised
  },
  avatarText: {
    color: theme.colors.opponent,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm
  },
  prompt: {
    marginTop: theme.spacing.xs,
    color: theme.colors.textSecondary,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm
  },
  code: {
    color: theme.colors.text,
    fontFamily: theme.fonts.mono,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.xs
  },
  match: (pressed: boolean) => ({
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.opponent,
    opacity: pressed ? 0.8 : 1
  }),
  matchText: {
    color: theme.colors.onOpponent,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  mismatch: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.lg
  },
  mismatchText: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  }
}))
