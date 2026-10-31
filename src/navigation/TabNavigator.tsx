import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { NavigationContainer } from '@react-navigation/native'

import Home from '@/screens/Home/home'
import NewGame from '@/screens/NewGame/newGame'

import { TabRoutes } from './routes'
import { TabParamList } from './types/navigation'

const Tab = createBottomTabNavigator<TabParamList>()

export default function TabNavigator() {
  return (
    <NavigationContainer>
      <Tab.Navigator screenOptions={{ headerShown: false, tabBarIconStyle: { display: 'none' } }}>
        <Tab.Screen name={TabRoutes.HOME} component={Home} />
        <Tab.Screen name={TabRoutes.NEW_GAME} component={NewGame} />
      </Tab.Navigator>
    </NavigationContainer>
  )
}
