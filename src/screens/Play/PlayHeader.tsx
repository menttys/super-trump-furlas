import { Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

type Props = {
  round: number
  total: number
  // Games with custom stats show who leads this round
  custom: boolean
  iLead: boolean
  opponentLabel: string
  myScore: number
  opponentScore: number
  opponent?: string
}

export function PlayHeader(props: Props) {
  const { round, total, custom, iLead, opponentLabel, myScore, opponentScore, opponent } = props
  return (
    <View style={styles.header}>
      <Text style={styles.round}>
        Round {round} <Text style={styles.roundOf}>of {total}</Text>
        {custom ? (
          <Text style={styles.leadTag(iLead)}>
            {'\n'}
            {iLead ? 'Your lead' : `${opponentLabel}'s lead`}
          </Text>
        ) : null}
      </Text>
      <Text style={styles.score}>
        You{' '}
        <Text style={styles.points}>
          {myScore} – {opponentScore}
        </Text>{' '}
        {opponent ?? ''}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  round: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  roundOf: {
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeights.regular
  },
  score: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.medium
  },
  points: {
    color: theme.colors.points,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold
  },
  leadTag: (mine: boolean) => ({
    color: mine ? theme.colors.primary : theme.colors.opponent,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  })
}))
