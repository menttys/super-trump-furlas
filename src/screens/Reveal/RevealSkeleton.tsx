import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { Skeleton } from '@/components/Skeleton'

// Header, the two face-down cards side by side and the score box
export function RevealSkeleton() {
  return (
    <>
      <View style={styles.header}>
        <Skeleton height={16} width={110} />
        <Skeleton height={12} width={140} />
      </View>
      <Skeleton height={28} style={styles.verdict} width='60%' />
      <View style={styles.cards}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.column}>
            <Skeleton height={12} width='50%' />
            <Skeleton height={240} radius={18} />
          </View>
        ))}
      </View>
      <Skeleton height={64} radius={14} />
    </>
  )
}

const styles = StyleSheet.create((theme) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  verdict: {
    alignSelf: 'center'
  },
  cards: {
    flexDirection: 'row',
    gap: theme.spacing.sm
  },
  column: {
    flex: 1,
    gap: theme.spacing.xs
  }
}))
