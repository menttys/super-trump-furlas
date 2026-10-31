import { StyleSheet } from 'react-native-unistyles'

import { theme } from './theme'

const themes = {
  light: theme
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
