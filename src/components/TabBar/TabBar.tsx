import { BottomTabBarProps } from '@react-navigation/bottom-tabs'
import { Image, ImageSourcePropType, Pressable, Text, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { TabRoutes } from '@/navigation/routes'

const ICONS: Record<string, ImageSourcePropType> = {
  [TabRoutes.HOME]: require('../../assets/png/icons/games.png'),
  [TabRoutes.NEW_GAME]: require('../../assets/png/icons/new-game.png')
}

const LABELS: Record<string, string> = {
  [TabRoutes.HOME]: 'Games',
  [TabRoutes.NEW_GAME]: 'New game'
}

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const { theme } = useUnistyles()

  return (
    <View style={styles.bar}>
      {state.routes.map((route, index) => {
        const focused = state.index === index
        const color = focused ? theme.colors.primary : theme.colors.textMuted

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true
          })
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name)
        }

        return (
          <Pressable
            key={route.key}
            accessibilityRole='tab'
            accessibilityState={{ selected: focused }}
            accessibilityLabel={LABELS[route.name]}
            onPress={onPress}
            style={styles.tab}
          >
            <Image source={ICONS[route.name]} style={[styles.icon, { tintColor: color }]} />
            <Text style={[styles.label, { color }]}>{LABELS[route.name]}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  bar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.overlayEnd,
    borderTopWidth: theme.borderWidths.sm,
    borderTopColor: theme.colors.border,
    paddingTop: theme.spacing.sm,
    paddingBottom: rt.insets.bottom
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 4
  },
  icon: {
    width: 18,
    height: 18
  },
  label: {
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold
  }
}))
