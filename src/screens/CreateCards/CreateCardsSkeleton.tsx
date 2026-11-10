import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { Skeleton } from '@/components/Skeleton'
import { DECK_SIZE } from '@/hooks/useGames'

const TILES = 6

// Title, card count, the segmented progress bar and a grid of card tiles
export function CreateCardsSkeleton() {
  return (
    <>
      <Skeleton height={28} width='60%' />
      <Skeleton height={12} width={110} />
      <View style={styles.progress}>
        {Array.from({ length: DECK_SIZE }, (_, i) => (
          <Skeleton height={6} key={i} radius={3} style={styles.segment} />
        ))}
      </View>
      <View style={styles.grid}>
        {Array.from({ length: TILES }, (_, i) => (
          <View key={i} style={styles.tile}>
            <Skeleton height={96} radius={12} />
            <Skeleton height={10} width='70%' />
          </View>
        ))}
      </View>
    </>
  )
}

const styles = StyleSheet.create((theme) => ({
  progress: {
    flexDirection: 'row',
    gap: 4
  },
  segment: {
    flex: 1
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs
  },
  tile: {
    width: '31%',
    gap: theme.spacing.xs
  }
}))
