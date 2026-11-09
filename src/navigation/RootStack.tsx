import { NavigationContainer } from '@react-navigation/native'
import type { StackCardInterpolationProps } from '@react-navigation/stack'
import { createStackNavigator } from '@react-navigation/stack'

import { useAutoReveal } from '@/hooks/useSeals'
import { CardForm } from '@/screens/CardForm'

import JoinGameStack from './JoinGameStack'
import { RootRoutes } from './routes'
import TabNavigator from './TabNavigator'
import { RootStackParamList } from './types/navigation'

const Stack = createStackNavigator<RootStackParamList>()

// The sheet slides up while the backdrop (overlay) fades in and out.
const sheetInterpolator = ({ current, layouts }: StackCardInterpolationProps) => ({
  cardStyle: {
    transform: [
      {
        translateY: current.progress.interpolate({
          inputRange: [0, 1],
          outputRange: [layouts.screen.height, 0]
        })
      }
    ]
  },
  overlayStyle: {
    opacity: current.progress.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 0.5]
    })
  }
})

export default function RootStack() {
  useAutoReveal()
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name={RootRoutes.TABS} component={TabNavigator} />
        <Stack.Screen name={RootRoutes.JOIN_GAME} component={JoinGameStack} />
        <Stack.Screen
          name={RootRoutes.CARD_FORM}
          component={CardForm}
          options={{
            presentation: 'transparentModal',
            cardOverlayEnabled: true,
            cardStyleInterpolator: sheetInterpolator
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  )
}
