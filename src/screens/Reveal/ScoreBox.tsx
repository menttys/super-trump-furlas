import { Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

type Props = {
  myScore: number
  theirScore: number
  opponentName: string
  nextPicker?: string
}

export function ScoreBox({ myScore, theirScore, opponentName, nextPicker }: Props) {
  return (
    <View style={styles.scoreBox}>
      <Text style={styles.scoreName}>You</Text>
      <Text style={styles.scoreValue}>
        {myScore} – {theirScore}
      </Text>
      <Text style={styles.scoreName}>{opponentName}</Text>
      {nextPicker ? <Text style={styles.nextPicker}>Next: {nextPicker} the stat</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  scoreBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surface
  },
  scoreName: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.medium
  },
  scoreValue: {
    color: theme.colors.points,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold
  },
  nextPicker: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs
  }
}))
