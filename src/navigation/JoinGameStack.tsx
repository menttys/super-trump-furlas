import { createStackNavigator } from '@react-navigation/stack'

import { JoinGame } from '@/screens/JoinGame'

import { JoinGameRoutes } from './routes'
import { JoinGameStackParamList } from './types/navigation'

const Stack = createStackNavigator<JoinGameStackParamList>()

export default function JoinGameStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={JoinGameRoutes.JOIN_GAME_FORM} component={JoinGame} />
    </Stack.Navigator>
  )
}
