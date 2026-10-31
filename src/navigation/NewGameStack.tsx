import { createStackNavigator } from '@react-navigation/stack'

import { CreateCards } from '@/screens/CreateCards'
import { Invite } from '@/screens/Invite'
import { NewGame } from '@/screens/NewGame'

import { NewGameRoutes } from './routes'
import { NewGameStackParamList } from './types/navigation'

const Stack = createStackNavigator<NewGameStackParamList>()

export default function NewGameStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name={NewGameRoutes.NEW_GAME_FORM} component={NewGame} />
      <Stack.Screen name={NewGameRoutes.CREATE_CARDS} component={CreateCards} />
      <Stack.Screen name={NewGameRoutes.INVITE} component={Invite} />
    </Stack.Navigator>
  )
}
