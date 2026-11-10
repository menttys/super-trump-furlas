import { useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { MAX_STATS, MAX_STAT_NAME, statId, validateStatName } from '@/utils/stats'
import type { StatDef } from '@/utils/stats'

const STAT_PLACEHOLDER = 'New stat, e.g. Passing'

type Props = {
  stats: StatDef[]
  onChange: Dispatch<SetStateAction<StatDef[]>>
}

// The custom stats of a game without a saved deck, with Overall always on
export function StatsEditor({ stats, onChange }: Props) {
  const { theme } = useUnistyles()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)

  const add = () => {
    const invalid = validateStatName(draft, stats)
    setError(invalid)
    if (invalid) return
    onChange((current) => [
      ...current,
      { id: statId(draft, current), name: draft.trim(), lowerWins: false }
    ])
    setDraft('')
  }

  const update = (id: string, change: (stat: StatDef) => StatDef) =>
    onChange((current) => current.map((stat) => (stat.id === id ? change(stat) : stat)))

  const remove = (id: string) => onChange((current) => current.filter((s) => s.id !== id))

  const canAdd = draft.trim().length > 0

  return (
    <>
      <View style={styles.header}>
        <Text style={styles.label}>Card stats</Text>
        <Text style={styles.counter}>
          {stats.length} of {MAX_STATS} + Overall
        </Text>
      </View>
      <Text style={styles.helper}>
        Type a name and tap Add, up to four stats. Each round, the leading player picks one to play.
      </Text>
      <View style={styles.box}>
        {stats.map((stat, index) => (
          <View key={stat.id} style={styles.row}>
            <Text style={styles.badge}>{index + 1}</Text>
            <TextInput
              maxLength={MAX_STAT_NAME}
              onChangeText={(name) => update(stat.id, (s) => ({ ...s, name }))}
              style={styles.name}
              value={stat.name}
            />
            <Pressable
              onPress={() => update(stat.id, (s) => ({ ...s, lowerWins: !s.lowerWins }))}
              style={styles.pill}
            >
              <Text style={styles.pillText}>
                {stat.lowerWins ? '↓ Lower wins' : '↑ Higher wins'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityLabel={`Remove ${stat.name}`}
              onPress={() => remove(stat.id)}
              style={styles.remove}
            >
              <Text style={styles.removeText}>✕</Text>
            </Pressable>
          </View>
        ))}
        {stats.length < MAX_STATS && (
          <View style={styles.addBox}>
            <View style={styles.addRow}>
              <TextInput
                maxLength={MAX_STAT_NAME}
                onChangeText={(text) => {
                  setDraft(text)
                  setError(null)
                }}
                onSubmitEditing={add}
                placeholder={STAT_PLACEHOLDER}
                placeholderTextColor={theme.colors.textMuted}
                returnKeyType='done'
                style={styles.addInput}
                value={draft}
              />
              <Pressable disabled={!canAdd} onPress={add} style={styles.addButton(canAdd)}>
                <Text style={styles.addButtonText}>+ Add</Text>
              </Pressable>
            </View>
            {error && <Text style={styles.error}>{error}</Text>}
            <Text style={styles.helper}>{MAX_STATS - stats.length} more can be added</Text>
          </View>
        )}
        <View style={styles.overall}>
          <Text style={styles.overallCheck}>✓</Text>
          <View style={styles.overallText}>
            <Text style={styles.overallTitle}>Overall</Text>
            <Text style={styles.overallSub}>Always on every card · can be played too</Text>
          </View>
        </View>
      </View>
    </>
  )
}

const styles = StyleSheet.create((theme) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between'
  },
  label: {
    marginTop: theme.spacing.xs,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  counter: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  helper: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs
  },
  error: {
    color: theme.colors.loss,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold
  },
  box: {
    overflow: 'hidden',
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surface
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    padding: theme.spacing.xs,
    borderBottomWidth: theme.borderWidths.sm,
    borderBottomColor: theme.colors.border
  },
  badge: {
    width: 28,
    height: 28,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surfaceRaised,
    color: theme.colors.text,
    fontWeight: theme.fontWeights.semibold,
    lineHeight: 28,
    textAlign: 'center'
  },
  name: {
    flex: 1,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  pill: {
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: 6,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.pill
  },
  pillText: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold
  },
  remove: {
    width: theme.sizes.touchTarget,
    height: theme.sizes.touchTarget,
    alignItems: 'center',
    justifyContent: 'center'
  },
  removeText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.md
  },
  addBox: {
    gap: 6,
    padding: theme.spacing.xs
  },
  addRow: {
    flexDirection: 'row',
    gap: theme.spacing.xs
  },
  addInput: {
    flex: 1,
    height: theme.sizes.touchTarget,
    paddingHorizontal: theme.spacing.sm,
    borderWidth: theme.borderWidths.sm,
    borderStyle: 'dashed',
    borderColor: theme.colors.primary,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.input,
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm
  },
  addButton: (enabled: boolean) => ({
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.lg,
    backgroundColor: enabled ? theme.colors.primary : theme.colors.surfaceRaised
  }),
  addButtonText: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  },
  overall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    padding: theme.spacing.xs,
    backgroundColor: 'rgba(245, 196, 81, 0.10)'
  },
  overallCheck: {
    width: 28,
    height: 28,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.points,
    color: theme.colors.onPoints,
    fontWeight: theme.fontWeights.bold,
    lineHeight: 28,
    textAlign: 'center'
  },
  overallText: {
    flex: 1
  },
  overallTitle: {
    color: theme.colors.points,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  overallSub: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.xs
  }
}))
