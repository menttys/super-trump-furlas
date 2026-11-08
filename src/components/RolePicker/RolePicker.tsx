import { Pressable, Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import type { InviteRole } from '@/hooks/useWorker'

const OPTIONS: { role: InviteRole; title: string; detail: string }[] = [
  { role: 'player', title: 'Player', detail: 'Can add cards and play' },
  { role: 'viewer', title: 'Viewer', detail: 'Can only watch' }
]

export function RolePicker({
  value,
  onChange
}: {
  value: InviteRole
  onChange: (role: InviteRole) => void
}) {
  return (
    <View accessibilityRole='radiogroup' style={styles.list}>
      {OPTIONS.map(({ role, title, detail }) => {
        const selected = role === value
        return (
          <Pressable
            accessibilityRole='radio'
            accessibilityState={{ checked: selected }}
            key={role}
            onPress={() => onChange(role)}
            style={styles.option(selected)}
          >
            <View style={styles.radio(selected)}>{selected && <View style={styles.dot} />}</View>
            <View>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.detail}>{detail}</Text>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  list: {
    gap: theme.spacing.xs
  },
  option: (selected: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.sm,
    borderWidth: selected ? theme.borderWidths.md : theme.borderWidths.sm,
    borderColor: selected ? theme.colors.primary : theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: selected ? theme.colors.primarySoft : theme.colors.surface
  }),
  radio: (selected: boolean) => ({
    alignItems: 'center',
    justifyContent: 'center',
    width: 22,
    height: 22,
    borderWidth: theme.borderWidths.md,
    borderColor: selected ? theme.colors.primary : theme.colors.borderStrong,
    borderRadius: theme.radii.pill
  }),
  dot: {
    width: 10,
    height: 10,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.primary
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  detail: {
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm
  }
}))
