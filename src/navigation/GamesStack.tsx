import { createStackNavigator } from '@react-navigation/stack'

import { Home } from '@/screens/Home'
import { Play } from '@/screens/Play'

import { GamesRoutes } from './routes'
import { GamesStackParamList } from './types/navigation'

const Stack = createStackNavigator<GamesStackParamList>()

export default function GamesStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={GamesRoutes.HOME} component={Home} />
      <Stack.Screen name={GamesRoutes.PLAY} component={Play} />
    </Stack.Navigator>
  )
}
