import { useWindowDimensions, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { Skeleton, SkeletonCard } from '@/components/Skeleton'

const HAND_TILES = 6

// Header, status banner, the big preview card and the hand grid, sized like the real ones
export function PlaySkeleton() {
  const { height } = useWindowDimensions()
  const preview = height * 0.3
  return (
    <>
      <View style={styles.header}>
        <Skeleton height={16} width={120} />
        <Skeleton height={20} width={60} />
      </View>
      <SkeletonCard style={styles.banner}>
        <Skeleton height={14} width='50%' />
        <Skeleton height={10} width='75%' />
      </SkeletonCard>
      <Skeleton height={preview} radius={18} />
      <Skeleton height={12} width={80} />
      <View style={styles.hand}>
        {Array.from({ length: HAND_TILES }, (_, i) => (
          <Skeleton height={preview / 3} key={i} radius={12} style={styles.tile} />
        ))}
      </View>
    </>
  )
}

const styles = StyleSheet.create((theme) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  banner: {
    gap: theme.spacing.xs
  },
  hand: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs
  },
  tile: {
    width: '31%'
  }
}))
