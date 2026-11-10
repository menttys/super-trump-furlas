import { Pressable, Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import type { PlayableStat } from '@/utils/stats'

type Props = {
  custom: boolean
  iLead: boolean
  chips: PlayableStat[]
  activeStatId?: string
  // The leader can't switch once Ready or locked
  disabled: boolean
  onChoose: (statId: string) => void
  // The stat the leader played, as the follower sees it
  stat: PlayableStat | null
  changedFrom: string | null
  opponentName: string
}

// The leader chooses the stat; the follower is told which stat to beat
export function StatPicker(props: Props) {
  const { custom, iLead, chips, activeStatId, disabled, onChoose, stat, changedFrom } = props
  const { opponentName } = props

  return (
    <>
      {custom && iLead ? (
        <View style={styles.stepBlock}>
          <Text style={styles.step}>1 · Choose the stat to play</Text>
          <View style={styles.chips}>
            {chips.map((chip) => (
              <Pressable
                accessibilityLabel={`Play ${chip.name}`}
                disabled={disabled}
                key={chip.id}
                onPress={() => onChoose(chip.id)}
                style={styles.chip(chip.id === activeStatId, disabled)}
              >
                <Text style={styles.chipAbbr(chip.id === activeStatId)}>{chip.abbr}</Text>
                <Text style={styles.chipName}>{chip.name}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.step}>2 · Choose your card</Text>
        </View>
      ) : custom && stat ? (
        <Text style={styles.step}>
          Pick the card with the {stat.lowerWins ? 'lowest' : 'best'} {stat.name} (
          {stat.lowerWins ? 'lower' : 'higher'} wins)
        </Text>
      ) : null}

      {changedFrom && stat && !iLead ? (
        <Text style={styles.note}>
          {opponentName} changed the stat to {stat.name}
        </Text>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create((theme) => ({
  note: {
    color: theme.colors.opponent,
    fontSize: theme.fontSizes.sm
  },
  stepBlock: {
    gap: theme.spacing.xs
  },
  step: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  },
  chips: {
    flexDirection: 'row',
    gap: 6
  },
  chip: (selected: boolean, disabled: boolean) => ({
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
    borderWidth: selected ? theme.borderWidths.md : theme.borderWidths.sm,
    borderColor: selected ? theme.colors.points : theme.colors.border,
    borderRadius: theme.radii.md,
    backgroundColor: selected ? theme.colors.drawSoft : theme.colors.surface,
    opacity: disabled && !selected ? 0.5 : 1
  }),
  chipAbbr: (selected: boolean) => ({
    color: selected ? theme.colors.points : theme.colors.text,
    fontFamily: theme.fonts.mono,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  }),
  chipName: {
    color: theme.colors.textMuted,
    fontSize: 10
  }
}))
