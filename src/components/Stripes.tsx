import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

const BARS = 24
const GAP = 22

// Diagonal stripes behind a card photo; the parent clips them with overflow hidden
export function Stripes() {
  return (
    <View pointerEvents='none' style={styles.container}>
      {Array.from({ length: BARS }, (_, i) => (
        <View key={i} style={styles.bar(i)} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
    backgroundColor: theme.colors.placeholder
  },
  bar: (index: number) => ({
    position: 'absolute',
    top: -200,
    left: index * GAP - 120,
    width: 10,
    height: 700,
    backgroundColor: theme.colors.placeholderStripe,
    transform: [{ rotate: '45deg' }]
  })
}))
