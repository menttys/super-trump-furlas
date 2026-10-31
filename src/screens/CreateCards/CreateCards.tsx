import { useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { CompositeNavigationProp } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { DECK_SIZE, useGames } from '@/hooks/useGames'
import { useWorker } from '@/hooks/useWorker'
import { NewGameRoutes, RootRoutes } from '@/navigation/routes'
import { NewGameStackParamList, RootStackParamList } from '@/navigation/types/navigation'

export function CreateCards() {
  const { theme } = useUnistyles()
  const navigation =
    useNavigation<
      CompositeNavigationProp<
        StackNavigationProp<NewGameStackParamList, NewGameRoutes.CREATE_CARDS>,
        StackNavigationProp<RootStackParamList>
      >
    >()
  const { params } = useRoute<RouteProp<NewGameStackParamList, NewGameRoutes.CREATE_CARDS>>()
  const { draftCards, removeCard, clearDraft } = useGames()
  const { send } = useWorker()

  const count = draftCards.length
  const remaining = DECK_SIZE - count
  const complete = remaining === 0

  const start = () => {
    if (!complete) return
    const ref = `${Date.now()}`
    send({ type: 'createGame', ref, name: params.gameName, playerName: params.playerName })
    clearDraft()
    navigation.navigate(NewGameRoutes.INVITE, { ...params, ref })
  }

  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={styles.container}
    >
      <StatusBar style='light' />
      <Pressable onPress={() => navigation.goBack()} style={styles.back}>
        <Text style={styles.backText}>‹ Back</Text>
      </Pressable>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{params.gameName}</Text>
        <Text style={styles.count}>
          <Text style={styles.countStrong}>{count}</Text> of {DECK_SIZE} cards
        </Text>
        <View style={styles.progress}>
          {Array.from({ length: DECK_SIZE }, (_, i) => (
            <View key={i} style={styles.segment(i < count)} />
          ))}
        </View>

        <View style={styles.grid}>
          {draftCards.map((card) => (
            <Pressable key={card.id} onLongPress={() => removeCard(card.id)} style={styles.card}>
              <View style={styles.photo}>
                <Text style={styles.photoIcon}>☺</Text>
                <View style={styles.points}>
                  <Text style={styles.pointsText}>{card.points}</Text>
                </View>
              </View>
              <Text numberOfLines={1} style={styles.cardName}>
                {card.name}
              </Text>
            </Pressable>
          ))}
          {!complete && (
            <Pressable
              onPress={() => navigation.navigate(RootRoutes.CARD_FORM)}
              style={[styles.card, styles.add]}
            >
              <Text style={styles.addPlus}>+</Text>
              <Text style={styles.addText}>Add card</Text>
            </Pressable>
          )}
        </View>
        {count > 0 && <Text style={styles.hint}>Long-press a card to remove it</Text>}

        <Pressable
          disabled={!complete}
          onPress={start}
          style={({ pressed }) => styles.button(pressed, complete)}
        >
          <Text style={styles.buttonText(complete)}>
            {complete
              ? 'Start game'
              : `Add ${remaining} more card${remaining === 1 ? '' : 's'} to start`}
          </Text>
        </Pressable>
      </ScrollView>
    </LinearGradient>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1,
    paddingTop: rt.insets.top + theme.spacing.md
  },
  back: {
    alignSelf: 'flex-start',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs
  },
  backText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.md
  },
  content: {
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    paddingBottom: theme.sizes.tabBar + theme.spacing.md
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold
  },
  count: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.md
  },
  countStrong: {
    color: theme.colors.text,
    fontWeight: theme.fontWeights.bold
  },
  progress: {
    flexDirection: 'row',
    gap: 4,
    marginBottom: theme.spacing.xs
  },
  segment: (filled: boolean) => ({
    flex: 1,
    height: 4,
    borderRadius: theme.radii.pill,
    backgroundColor: filled ? theme.colors.points : theme.colors.border
  }),
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs
  },
  card: {
    width: '31%',
    flexGrow: 1,
    maxWidth: '32%',
    overflow: 'hidden',
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface
  },
  photo: {
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.placeholder
  },
  photoIcon: {
    color: theme.colors.placeholderIcon,
    fontSize: theme.fontSizes.xl
  },
  points: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.onPoints
  },
  pointsText: {
    color: theme.colors.points,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  },
  cardName: {
    padding: theme.spacing.xs,
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  add: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 130,
    borderStyle: 'dashed',
    borderColor: theme.colors.borderStrong
  },
  addPlus: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.xl
  },
  addText: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  },
  hint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    textAlign: 'center'
  },
  button: (pressed: boolean, enabled: boolean) => ({
    marginTop: theme.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderRadius: theme.radii.lg,
    backgroundColor: enabled
      ? pressed
        ? theme.colors.primaryActive
        : theme.colors.primary
      : theme.colors.surfaceRaised
  }),
  buttonText: (enabled: boolean) => ({
    color: enabled ? theme.colors.onPrimary : theme.colors.textMuted,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  })
}))
