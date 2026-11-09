import { jest } from '@jest/globals'

jest.mock('react-native-unistyles', () => {
  const { theme } = require('./src/styles/theme')
  const runtime = { insets: { top: 0, bottom: 0 } }
  return {
    StyleSheet: { create: (styles) => styles(theme, runtime), absoluteFill: {} },
    useUnistyles: () => ({ theme })
  }
})

jest.mock('@react-navigation/native', () => {
  const { navigation, route } = require('./src/screens/__tests__/helpers')
  return { useNavigation: () => navigation, useRoute: () => route, useIsFocused: () => true }
})

jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'))
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'))
