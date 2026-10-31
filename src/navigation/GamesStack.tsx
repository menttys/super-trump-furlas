import { createStackNavigator } from '@react-navigation/stack'

import { Home } from '@/screens/Home'
import { GameOver } from '@/screens/GameOver'
import { Play } from '@/screens/Play'
import { Reveal } from '@/screens/Reveal'

import { GamesRoutes } from './routes'
import { GamesStackParamList } from './types/navigation'

const Stack = createStackNavigator<GamesStackParamList>()

export default function GamesStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={GamesRoutes.HOME} component={Home} />
      <Stack.Screen name={GamesRoutes.PLAY} component={Play} />
      <Stack.Screen
        name={GamesRoutes.REVEAL}
        component={Reveal}
        options={{ gestureEnabled: false }}
      />
      <Stack.Screen
        name={GamesRoutes.GAME_OVER}
        component={GameOver}
        options={{ gestureEnabled: false }}
      />
    </Stack.Navigator>
  )
}
