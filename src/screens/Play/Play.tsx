import { useNavigation, useRoute } from '@react-navigation/native'
import type { NavigationProp, RouteProp } from '@react-navigation/native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View
} from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { CardPhoto } from '@/components/CardPhoto'
import { GamePhoto } from '@/components/GamePhoto'
import { CompromisedCard } from '@/components/CompromisedCard'
import { ConfirmCodeCard } from '@/components/ConfirmCodeCard'
import { useLeaveGame } from '@/hooks/useLeaveGame'
import { useSeals } from '@/hooks/useSeals'
import { useWorker } from '@/hooks/useWorker'
import { GamesRoutes } from '@/navigation/routes'
import { GamesStackParamList } from '@/navigation/types/navigation'
import { toPlayState, valueOf } from '@/utils/play'
import { createSalt, sealOf } from '@/utils/seal'
import { playableStats } from '@/utils/stats'

// The picked card is a share of the screen height; shorter screens scroll
const CARD_HEIGHT_RATIO = 0.3

export function Play() {
  const { theme } = useUnistyles()
  const { height: windowHeight } = useWindowDimensions()
  const navigation = useNavigation<NavigationProp<GamesStackParamList>>()
  const { params } = useRoute<RouteProp<GamesStackParamList, GamesRoutes.PLAY>>()
  const { games, send, error } = useWorker()
  const { leave, leaving, leaveError } = useLeaveGame(() => navigation.goBack())

  const game = games.find(({ id }) => id === params.gameId)
  const secrets = useSeals((state) => state.secrets)
  const keepSecret = useSeals((state) => state.keep)
  const forgetSecret = useSeals((state) => state.forget)
  const play = useMemo(() => (game ? toPlayState(game, secrets) : null), [game, secrets])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // The leader's own choice before Ready; once Ready the saved lead record wins
  const [chosenStatId, setChosenStatId] = useState<string | null>(null)

  // Follow the saved pick, so a pick made on another run or a new round shows up here
  const savedPickId = play?.myPickId ?? null
  const round = play?.round
  useEffect(() => {
    setSelectedId(savedPickId)
    setChosenStatId(null)
  }, [savedPickId, round])

  // Open the reveal when a round completes while this screen is open. Rounds already
  // finished when the game was opened were revealed before, so they are skipped.
  const completed = play?.results.length
  const revealed = useRef<number | null>(null)
  const [, setRevealedTick] = useState(0)
  // A layout effect navigates before the next round is painted, so it never flashes up first
  useLayoutEffect(() => {
    if (completed === undefined) return
    const seen = revealed.current
    revealed.current = completed
    if (seen === null || completed <= seen) return
    navigation.navigate(GamesRoutes.REVEAL, { gameId: params.gameId, round: completed })
    setRevealedTick((tick) => tick + 1)
  }, [completed, navigation, params.gameId])
  // A result nobody has seen yet: render nothing of the next round until the reveal opens
  const revealPending = completed !== undefined && revealed.current !== null && completed > revealed.current

  // The follower is told calmly when the leader switches the stat they are already looking at
  const seenStat = useRef<{ round: number; id: string } | null>(null)
  const [changedFrom, setChangedFrom] = useState<string | null>(null)
  const followerStatId = play && play.leader === 'opponent' ? play.statId : null
  useEffect(() => {
    if (!play || !followerStatId) {
      seenStat.current = null
      setChangedFrom(null)
      return
    }
    const seen = seenStat.current
    if (seen && seen.round === play.round && seen.id !== followerStatId) {
      setChangedFrom(seen.id)
    } else if (!seen || seen.round !== play.round) {
      setChangedFrom(null)
    }
    seenStat.current = { round: play.round, id: followerStatId }
  }, [play, followerStatId])

  const cardRefs = useRef(new Map<string, View>())
  const previewRef = useRef<View>(null)
  const progress = useRef(new Animated.Value(0)).current
  const [flight, setFlight] = useState<{
    id: string
    name: string
    points: number
    values?: Record<string, number>
    overall?: number
    from: { x: number; y: number; width: number; height: number }
    to: { x: number; y: number; width: number; height: number }
  } | null>(null)

  const pick = (card: {
    id: string
    name: string
    points: number
    values?: Record<string, number>
    overall?: number
  }) => {
    // A follower can't choose before the lead is in: they need to know the stat
    if (!game?.writable || card.id === selectedId || (custom && !iLead && !play?.stat)) return
    setSelectedId(card.id)
    const slot = cardRefs.current.get(card.id)
    const target = previewRef.current
    if (!slot || !target) return
    slot.measureInWindow((sx, sy, sw, sh) => {
      target.measureInWindow((tx, ty, tw, th) => {
        progress.stopAnimation()
        progress.setValue(0)
        setFlight({
          id: card.id,
          name: card.name,
          points: card.points,
          values: card.values,
          overall: card.overall,
          from: { x: sx, y: sy, width: sw, height: sh },
          to: { x: tx, y: ty, width: tw, height: th }
        })
        Animated.timing(progress, {
          toValue: 1,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true
        }).start(({ finished }) => {
          if (finished) setFlight(null)
        })
      })
    })
  }

  if (revealPending) {
    return (
      <LinearGradient
        colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
        style={styles.container}
      />
    )
  }

  if (!game || !play) {
    return (
      <LinearGradient
        colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
        style={styles.container}
      >
        <Pressable onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        {/* The worker drops the game from its list just before it confirms the leave */}
        <Text style={styles.muted}>{leaving ? 'Leaving…' : 'Game not found'}</Text>
      </LinearGradient>
    )
  }

  const custom = play.stats.length > 0
  const chips = playableStats(play.stats)
  const iLead = play.leader === 'me'
  // The leader sees their own choice (Overall until they pick); the follower waits for the lead
  const activeStat = !custom
    ? null
    : iLead
      ? (chips.find(({ id }) => id === (play.statId ?? chosenStatId)) ?? chips[0])
      : play.stat
  const statValue = (card: {
    points: number
    values?: Record<string, number>
    overall?: number
  }) => (activeStat ? valueOf(card as never, activeStat.id) : card.points)
  const opponentLabel = play.opponent ?? 'Your opponent'
  const selected = play.hand.find(({ id }) => id === selectedId)
  // Values leave the hand slot for the big card once picked; the big card shows them after landing
  const arrived = !!selected && flight?.id !== selected.id
  const confirmed = play.myPicked
  const waitingForOpponent = !play.opponentPicked
  const opponentName = opponentLabel

  // A guest checks the code against the host, the same one the host sees for them
  const hostCheck =
    game.hostKey !== game.writerKey
      ? game.players.find(({ writerKey, confirmed }) => writerKey === game.writerKey && !confirmed)
      : undefined

  const ready = () => {
    if (!selected || !game.writable) return
    if (custom && iLead && activeStat) {
      send({
        type: 'add',
        gameId: game.id,
        key: play.leadKey,
        value: JSON.stringify({ statId: activeStat.id })
      })
    }
    // Only the seal goes into the vault; the card and salt stay here until both players are Ready
    const salt = createSalt()
    keepSecret(game.id, play.round, selected.id, salt)
    send({
      type: 'add',
      gameId: game.id,
      key: play.pickKey,
      value: JSON.stringify({ seal: sealOf(selected.id, salt) })
    })
  }

  // Only possible while the opponent hasn't picked, otherwise the round is sealed
  const unselect = () => {
    send({ type: 'remove', gameId: game.id, key: play.pickKey })
    forgetSecret(game.id, play.round)
    setSelectedId(null)
  }

  const statName = activeStat?.name
  const waitingForLead = custom && !iLead && !play.stat
  const status = play.locked
    ? 'Both cards are in'
    : custom && iLead
      ? confirmed
        ? `${opponentName} sees ${statName}`
        : `${opponentName} is waiting for your lead`
      : waitingForLead
        ? `${opponentName} is choosing the stat…`
        : play.opponentPicked
          ? `${opponentName} sealed a card and is playing ${statName ?? ''}`.trim()
          : `${opponentName} is choosing…`

  const statusDetail = play.locked
    ? 'Your picks are sealed for this round.'
    : custom && iLead
      ? confirmed
        ? `They are picking a card to beat yours on ${statName}…`
        : 'They only see the stat you choose, never your card.'
      : waitingForLead
        ? 'No rush. The stat shows up here when they play.'
        : play.opponentPicked
          ? 'Pick a card and press Ready.'
          : 'No rush. Your pick is saved even if they go offline.'

  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={styles.container}
    >
      <StatusBar style='light' />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.round}>
            Round {play.round} <Text style={styles.roundOf}>of {play.hand.length}</Text>
            {custom ? (
              <Text style={styles.leadTag(iLead)}>
                {'\n'}
                {iLead ? 'Your lead' : `${opponentLabel}'s lead`}
              </Text>
            ) : null}
          </Text>
          <Text style={styles.score}>
            You{' '}
            <Text style={styles.points}>
              {play.myScore} – {play.opponentScore}
            </Text>{' '}
            {play.opponent ?? ''}
          </Text>
        </View>

        <View style={styles.status(play.opponentPicked)}>
          <View style={styles.statusText}>
            <Text style={styles.statusTitle}>{status}</Text>
            <Text style={styles.statusDetail}>{statusDetail}</Text>
          </View>
        </View>

        {custom && iLead ? (
          <View style={styles.stepBlock}>
            <Text style={styles.step}>1 · Choose the stat to play</Text>
            <View style={styles.chips}>
              {chips.map((chip) => (
                <Pressable
                  accessibilityLabel={`Play ${chip.name}`}
                  disabled={confirmed || play.locked}
                  key={chip.id}
                  onPress={() => setChosenStatId(chip.id)}
                  style={styles.chip(chip.id === activeStat?.id, confirmed || play.locked)}
                >
                  <Text style={styles.chipAbbr(chip.id === activeStat?.id)}>{chip.abbr}</Text>
                  <Text style={styles.chipName}>{chip.name}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.step}>2 · Choose your card</Text>
          </View>
        ) : custom && play.stat ? (
          <Text style={styles.step}>
            Pick the card with the {play.stat.lowerWins ? 'lowest' : 'best'} {play.stat.name} (
            {play.stat.lowerWins ? 'lower' : 'higher'} wins)
          </Text>
        ) : null}

        {changedFrom && play.stat && !iLead ? (
          <Text style={styles.note}>
            {opponentName} changed the stat to {play.stat.name}
          </Text>
        ) : null}

        <View style={styles.preview}>
          <View
            ref={previewRef}
            style={styles.selectedCard(!!selected, windowHeight * CARD_HEIGHT_RATIO)}
          >
            {selected ? (
              <GamePhoto
                cardId={selected.id}
                gameId={game.id}
                hasPhoto={selected.hasPhoto}
                style={styles.photo}
              />
            ) : (
              <CardPhoto style={styles.photo} />
            )}
            <View style={styles.cardFooter}>
              <View style={styles.cardInfo}>
                <Text style={styles.overall}>{(activeStat?.name ?? 'Overall').toUpperCase()}</Text>
                <Text numberOfLines={1} style={styles.cardName}>
                  {selected ? (arrived ? selected.name : '') : 'Pick a card'}
                </Text>
              </View>
              <Text style={styles.cardPoints}>
                {selected ? (arrived ? statValue(selected) : '') : '–'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.bottom}>
          <Text style={styles.handLabel}>
            {activeStat
              ? `Your hand · showing ${activeStat.name}`
              : 'Your hand · used cards are greyed out'}
          </Text>
          {play.hand.length === 0 ? (
            <Text style={styles.muted}>You have no cards in this game yet</Text>
          ) : (
            <View style={styles.hand}>
              {play.hand.map((card) => {
                const usedRound = play.usedRounds.get(card.id)
                const used = usedRound !== undefined
                return (
                  <Pressable
                    disabled={used || play.locked || waitingForLead}
                    key={card.id}
                    onPress={() => pick(card)}
                    ref={(node) => {
                      if (node) cardRefs.current.set(card.id, node)
                      else cardRefs.current.delete(card.id)
                    }}
                    style={styles.handCard(
                      card.id === selectedId,
                      used,
                      (windowHeight * CARD_HEIGHT_RATIO) / 3
                    )}
                  >
                    <GamePhoto
                      cardId={card.id}
                      gameId={game.id}
                      hasPhoto={card.hasPhoto}
                      icon={false}
                      style={styles.handPhoto}
                    />
                    <View style={styles.handFooter}>
                      <Text numberOfLines={1} style={styles.handName(used)}>
                        {card.name}
                      </Text>
                      <Text style={styles.handPoints(used)}>
                        {used ? `R${usedRound}` : statValue(card)}
                      </Text>
                    </View>
                  </Pressable>
                )
              })}
            </View>
          )}

          {error?.action === 'add' || error?.action === 'remove' ? (
            <Text style={styles.error}>{error.message}</Text>
          ) : null}

          {game.compromised ? (
            <CompromisedCard error={leaveError} leaving={leaving} onLeave={() => leave(game.id)} />
          ) : hostCheck ? (
            <ConfirmCodeCard
              code={hostCheck.code}
              name={opponentName}
              onMatch={() =>
                send({ type: 'confirmPlayer', gameId: game.id, writerKey: hostCheck.writerKey })
              }
              onMismatch={() =>
                send({ type: 'rejectPlayer', gameId: game.id, writerKey: hostCheck.writerKey })
              }
              subtitle='Name chosen by them, not verified'
              title={`Playing with ${opponentName}`}
            />
          ) : null}

          {!game.writable ? (
            <Text style={styles.muted}>Viewer · you can only watch this game</Text>
          ) : confirmed && waitingForOpponent ? (
            <Pressable onPress={unselect} style={styles.secondary}>
              <Text style={styles.secondaryText}>
                Waiting for {opponentName} ·{' '}
                {custom && iLead ? 'Change stat or card' : 'Change pick'}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              disabled={!selected || play.locked || confirmed || waitingForLead}
              onPress={ready}
              style={({ pressed }) =>
                styles.button(pressed, !!selected && !play.locked && !confirmed)
              }
            >
              <Text style={styles.buttonText(!!selected && !play.locked && !confirmed)}>
                {play.locked
                  ? 'Both ready · revealing…'
                  : custom && iLead && statName
                    ? `Play ${statName} · Ready`
                    : 'Ready'}
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
      {flight ? (
        <Animated.View
          pointerEvents='none'
          style={[
            styles.flying,
            {
              left: flight.from.x,
              top: flight.from.y,
              width: flight.from.width,
              height: flight.from.height,
              transform: [
                {
                  translateX: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [
                      0,
                      flight.to.x + flight.to.width / 2 - (flight.from.x + flight.from.width / 2)
                    ]
                  })
                },
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [
                      0,
                      flight.to.y + flight.to.height - 40 - (flight.from.y + flight.from.height)
                    ]
                  })
                },
                { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }
              ],
              opacity: progress.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] })
            }
          ]}
        >
          <Text numberOfLines={1} style={styles.handName(false)}>
            {flight.name}
          </Text>
          <Text style={styles.handPoints(false)}>{statValue(flight)}</Text>
        </Animated.View>
      ) : null}
    </LinearGradient>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1
  },
  content: {
    flexGrow: 1,
    gap: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
    paddingTop: rt.insets.top + theme.spacing.md,
    paddingBottom: theme.sizes.tabBar + theme.spacing.md
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  back: {
    paddingVertical: theme.spacing.xs
  },
  backText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.md
  },
  round: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  roundOf: {
    color: theme.colors.textSecondary,
    fontWeight: theme.fontWeights.regular
  },
  score: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.medium
  },
  points: {
    color: theme.colors.points,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold
  },
  leadTag: (mine: boolean) => ({
    color: mine ? theme.colors.primary : theme.colors.opponent,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold
  }),
  note: {
    color: theme.colors.opponent,
    fontSize: theme.fontSizes.sm
  },
  stepBlock: {
    gap: theme.spacing.xs
  },
  step: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  },
  chips: {
    flexDirection: 'row',
    gap: 6
  },
  chip: (selected: boolean, disabled: boolean) => ({
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.xs,
    borderWidth: selected ? theme.borderWidths.md : theme.borderWidths.sm,
    borderColor: selected ? theme.colors.points : theme.colors.border,
    borderRadius: theme.radii.md,
    backgroundColor: selected ? theme.colors.drawSoft : theme.colors.surface,
    opacity: disabled && !selected ? 0.5 : 1
  }),
  chipAbbr: (selected: boolean) => ({
    color: selected ? theme.colors.points : theme.colors.text,
    fontFamily: theme.fonts.mono,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  }),
  chipName: {
    color: theme.colors.textMuted,
    fontSize: 10
  },
  muted: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  status: (opponentPicked: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderWidth: theme.borderWidths.sm,
    borderColor: opponentPicked ? theme.colors.winBorder : theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: opponentPicked ? theme.colors.winSoft : theme.colors.surface
  }),
  statusThumb: {
    width: 44,
    height: 60,
    overflow: 'hidden',
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.sm
  },
  statusText: {
    flex: 1,
    gap: 2
  },
  statusTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold
  },
  statusDetail: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs
  },
  preview: {
    alignItems: 'center'
  },
  selectedCard: (active: boolean, height: number) => ({
    height,
    aspectRatio: 0.77,
    overflow: 'hidden',
    borderWidth: theme.borderWidths.md,
    borderColor: active ? theme.colors.points : theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surfaceInset
  }),
  photo: {
    flex: 1
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.sm,
    backgroundColor: theme.colors.surfaceInset
  },
  cardInfo: {
    flex: 1
  },
  overall: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.xs,
    letterSpacing: 1.5
  },
  cardName: {
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold
  },
  cardPoints: {
    color: theme.colors.points,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.bold
  },
  bottom: {
    gap: theme.spacing.sm
  },
  handLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  hand: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs
  },
  handCard: (selected: boolean, used: boolean, height: number) => ({
    height,
    aspectRatio: 0.75,
    overflow: 'hidden',
    borderWidth: selected ? theme.borderWidths.md : theme.borderWidths.sm,
    borderColor: selected ? theme.colors.points : theme.colors.border,
    borderRadius: theme.radii.md,
    opacity: used ? 0.5 : 1
  }),
  handPhoto: {
    flex: 1
  },
  handFooter: {
    alignItems: 'center',
    paddingVertical: 4,
    backgroundColor: theme.colors.surfaceInset
  },
  handName: (used: boolean) => ({
    color: used ? theme.colors.textMuted : theme.colors.text,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.semibold
  }),
  handPoints: (used: boolean) => ({
    color: used ? theme.colors.textMuted : theme.colors.points,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  }),
  flying: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 6
  },
  error: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.sm
  },
  button: (pressed: boolean, enabled: boolean) => ({
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    marginTop: theme.spacing.xs,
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
  }),
  secondary: {
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    marginTop: theme.spacing.xs,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.lg
  },
  secondaryText: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  }
}))
