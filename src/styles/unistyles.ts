import { StyleSheet } from 'react-native-unistyles'

import { lightTheme } from './theme'

const themes = {
  light: lightTheme
}

type AppThemes = typeof themes

declare module 'react-native-unistyles' {
  export interface UnistylesThemes extends AppThemes {}
}

StyleSheet.configure({
  themes,
  settings: {
    initialTheme: 'light'
  }
})
