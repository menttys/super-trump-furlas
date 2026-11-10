import { Text, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { GAME_CARD_HEIGHT } from '@/components/GameCard'
import { Skeleton, SkeletonCard } from '@/components/Skeleton'

// Stands in for the Won / Lost / Win streak tiles
export function StatsSkeleton() {
  return (
    <View style={styles.stats}>
      {[0, 1, 2].map((i) => (
        <SkeletonCard key={i} style={styles.stat}>
          <Skeleton height={34} radius={8} width={28} />
          <Skeleton height={12} width={50} />
        </SkeletonCard>
      ))}
    </View>
  )
}

// Stands in for the game sections, shaped like GameCard rows so nothing moves when they land
export function SectionsSkeleton() {
  return (
    <View style={styles.sections}>
      <Text style={styles.sectionTitle}>IN PROGRESS</Text>
      <GameRowSkeleton />
      <GameRowSkeleton />
      <Text style={styles.sectionTitle}>FINISHED</Text>
      <GameRowSkeleton />
      <GameRowSkeleton />
      <GameRowSkeleton />
    </View>
  )
}

function GameRowSkeleton() {
  return (
    <SkeletonCard style={styles.row}>
      <Skeleton height={36} radius={18} width={36} />
      <View style={styles.info}>
        <Skeleton height={12} width='60%' />
        <Skeleton height={8} width='40%' />
      </View>
      <View style={styles.result}>
        <Skeleton height={20} width={34} />
        <Skeleton height={8} width={24} />
      </View>
    </SkeletonCard>
  )
}

const styles = StyleSheet.create((theme) => ({
  stats: {
    flexDirection: 'row',
    gap: theme.spacing.xs
  },
  stat: {
    flex: 1,
    gap: theme.spacing.xs
  },
  sections: {
    gap: theme.spacing.xs
  },
  sectionTitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold,
    letterSpacing: 1,
    paddingTop: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    height: GAME_CARD_HEIGHT,
    marginHorizontal: theme.spacing.md
  },
  info: {
    flex: 1,
    gap: theme.spacing.xs
  },
  result: {
    alignItems: 'flex-end',
    gap: theme.spacing.xs
  }
}))
