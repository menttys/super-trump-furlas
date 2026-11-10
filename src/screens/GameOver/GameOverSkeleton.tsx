import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { Skeleton, SkeletonCard } from '@/components/Skeleton'

const ROUNDS = 5

// Header, result hero and the round rows
export function GameOverSkeleton() {
  return (
    <>
      <View style={styles.header}>
        <Skeleton height={16} width='45%' />
        <View style={styles.actions}>
          <Skeleton height={44} radius={12} width={44} />
          <Skeleton height={44} radius={12} width={44} />
        </View>
      </View>
      <View style={styles.hero}>
        <Skeleton height={64} radius={32} width={64} />
        <Skeleton height={24} width='55%' />
        <Skeleton height={12} width='75%' />
      </View>
      <View style={styles.rounds}>
        {Array.from({ length: ROUNDS }, (_, i) => (
          <SkeletonCard key={i} style={styles.round}>
            <Skeleton height={10} width='30%' />
            <Skeleton height={14} width='80%' />
          </SkeletonCard>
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
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.xs
  },
  hero: {
    alignItems: 'center',
    gap: theme.spacing.sm
  },
  rounds: {
    gap: theme.spacing.xs
  },
  round: {
    gap: theme.spacing.xs
  }
}))
