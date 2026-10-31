import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'

import { TabBar } from '@/components/TabBar'
import { Home } from '@/screens/Home'
import NewGameStack from './NewGameStack'

import { TabRoutes } from './routes'
import { TabParamList } from './types/navigation'

const Tab = createBottomTabNavigator<TabParamList>()

export default function TabNavigator() {
  return (
    <Tab.Navigator
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name={TabRoutes.HOME} component={Home} />
      <Tab.Screen name={TabRoutes.NEW_GAME} component={NewGameStack} />
    </Tab.Navigator>
  )
}
