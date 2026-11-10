import { Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

type Props = {
  status: string
  detail: string
  // The banner turns green once the opponent has sealed a card
  opponentPicked: boolean
}

export function StatusBanner({ status, detail, opponentPicked }: Props) {
  return (
    <View style={styles.status(opponentPicked)}>
      <View style={styles.text}>
        <Text style={styles.title}>{status}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  status: (opponentPicked: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderWidth: theme.borderWidths.sm,
    borderColor: opponentPicked ? theme.colors.winBorder : theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: opponentPicked ? theme.colors.winSoft : theme.colors.surface
  }),
  text: {
    flex: 1,
    gap: 2
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  },
  detail: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs
  }
}))
