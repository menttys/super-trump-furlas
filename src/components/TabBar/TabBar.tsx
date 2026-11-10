import { BottomTabBarProps } from '@react-navigation/bottom-tabs'
import { Image, ImageSourcePropType, Pressable, Text, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { useWorker } from '@/hooks/useWorker'
import { TabRoutes } from '@/navigation/routes'
import { toGameCard } from '@/utils/gameCard'

const ICONS: Record<string, ImageSourcePropType> = {
  [TabRoutes.HOME]: require('../../../assets/png/icons/games.png'),
  [TabRoutes.NEW_GAME]: require('../../../assets/png/icons/new-game.png')
}

const LABELS: Record<string, string> = {
  [TabRoutes.HOME]: 'Games',
  [TabRoutes.NEW_GAME]: 'New game'
}

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const { theme } = useUnistyles()
  const games = useWorker((worker) => worker.games)
  const ready = useWorker((worker) => worker.ready)
  // A game is waiting on you; shown on Games while you are somewhere else, once every game has loaded
  const waiting = ready && games.some((game) => toGameCard(game).badge === 'yourTurn')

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
            <View>
              <Image source={ICONS[route.name]} style={[styles.icon, { tintColor: color }]} />
              {route.name === TabRoutes.HOME && waiting && !focused ? (
                <View style={styles.dot} />
              ) : null}
            </View>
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
  dot: {
    position: 'absolute',
    top: -3,
    right: -6,
    width: 8,
    height: 8,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.points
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
