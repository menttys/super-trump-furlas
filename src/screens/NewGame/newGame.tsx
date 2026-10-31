import { Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

export default function NewGame() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>New Game</Text>
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  title: {
    fontSize: theme.fontSizes.md
  }
}))
