import { useNavigation, useRoute } from '@react-navigation/native'
import type { NavigationProp, RouteProp } from '@react-navigation/native'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { SkeletonGroup } from '@/components/Skeleton'
import { useCardFlight } from '@/hooks/useCardFlight'
import { useLeaveGame } from '@/hooks/useLeaveGame'
import { useRevealOnComplete } from '@/hooks/useRevealOnComplete'
import { useSeals } from '@/hooks/useSeals'
import { useStatChangeNotice } from '@/hooks/useStatChangeNotice'
import { useWorker } from '@/hooks/useWorker'
import type { HandCard } from '@/hooks/useWorker'
import { GamesRoutes } from '@/navigation/routes'
import { GamesStackParamList } from '@/navigation/types/navigation'
import { toPlayState } from '@/utils/play'
import {
  getActiveStat,
  getHandLabel,
  getHostCheck,
  getPlayStatus,
  getReadyLabel,
  statValue
} from '@/utils/playStatus'
import { createSalt, sealOf } from '@/utils/seal'
import { playableStats } from '@/utils/stats'

import { FlyingCard } from './FlyingCard'
import { Hand } from './Hand'
import { PickedCard } from './PickedCard'
import { PlayActions } from './PlayActions'
import { PlayBackground } from './PlayBackground'
import { PlayHeader } from './PlayHeader'
import { PlaySkeleton } from './PlaySkeleton'
import { StatPicker } from './StatPicker'
import { StatusBanner } from './StatusBanner'

// The picked card is a share of the screen height; shorter screens scroll
const CARD_HEIGHT_RATIO = 0.3

export function Play() {
  const { height: windowHeight } = useWindowDimensions()
  const navigation = useNavigation<NavigationProp<GamesStackParamList>>()
  const { params } = useRoute<RouteProp<GamesStackParamList, GamesRoutes.PLAY>>()
  const { games, send, error, ready: loaded } = useWorker()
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

  const revealPending = useRevealOnComplete(play?.results.length, params.gameId, navigation)
  const changedFrom = useStatChangeNotice(
    round,
    play && play.leader === 'opponent' ? play.statId : null
  )
  const { flight, flightStyle, previewRef, registerCardRef, fly } = useCardFlight()

  // A result nobody has seen yet: render nothing of the next round until the reveal opens
  if (revealPending) return <PlayBackground />

  // The game can't be told missing until every vault has opened
  if (!loaded && (!game || !play)) {
    return (
      <PlayBackground>
        <View style={styles.content}>
          <SkeletonGroup>
            <PlaySkeleton />
          </SkeletonGroup>
        </View>
      </PlayBackground>
    )
  }

  if (!game || !play) {
    return (
      <PlayBackground>
        <Pressable onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        {/* The worker drops the game from its list just before it confirms the leave */}
        <Text style={styles.muted}>{leaving ? 'Leaving…' : 'Game not found'}</Text>
      </PlayBackground>
    )
  }

  const custom = play.stats.length > 0
  const chips = playableStats(play.stats)
  const iLead = play.leader === 'me'
  const activeStat = getActiveStat({
    custom,
    iLead,
    chips,
    statId: play.statId ?? chosenStatId,
    stat: play.stat
  })
  const valueOfCard = (card: Pick<HandCard, 'points' | 'values' | 'overall'>) =>
    statValue(card, activeStat)
  const opponentName = play.opponent ?? 'Your opponent'
  const selected = play.hand.find(({ id }) => id === selectedId)
  // Values leave the hand slot for the big card once picked; the big card shows them after landing
  const arrived = !!selected && flight?.id !== selected.id
  const confirmed = play.myPicked
  const waitingForLead = custom && !iLead && !play.stat
  const hostCheck = getHostCheck(game)
  const { status, statusDetail } = getPlayStatus({
    locked: play.locked,
    custom,
    iLead,
    confirmed,
    waitingForLead,
    opponentPicked: play.opponentPicked,
    opponentName,
    statName: activeStat?.name
  })

  const pick = (card: HandCard) => {
    // A follower can't choose before the lead is in: they need to know the stat
    if (!game.writable || card.id === selectedId || waitingForLead) return
    setSelectedId(card.id)
    fly(card)
  }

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

  const cardHeight = windowHeight * CARD_HEIGHT_RATIO

  return (
    <PlayBackground diagonal>
      <StatusBar style='light' />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <PlayHeader
          custom={custom}
          iLead={iLead}
          myScore={play.myScore}
          opponent={play.opponent}
          opponentLabel={opponentName}
          opponentScore={play.opponentScore}
          round={play.round}
          total={play.hand.length}
        />

        <StatusBanner detail={statusDetail} opponentPicked={play.opponentPicked} status={status} />

        <StatPicker
          activeStatId={activeStat?.id}
          changedFrom={changedFrom}
          chips={chips}
          custom={custom}
          disabled={confirmed || play.locked}
          iLead={iLead}
          onChoose={setChosenStatId}
          opponentName={opponentName}
          stat={play.stat}
        />

        <PickedCard
          arrived={arrived}
          gameId={game.id}
          height={cardHeight}
          ref={previewRef}
          selected={selected}
          statName={activeStat?.name}
          value={selected ? valueOfCard(selected) : 0}
        />

        <View style={styles.bottom}>
          <Text style={styles.muted}>{getHandLabel(activeStat)}</Text>
          <Hand
            cardHeight={cardHeight / 3}
            cards={play.hand}
            disabled={play.locked || waitingForLead}
            gameId={game.id}
            onPick={pick}
            registerRef={registerCardRef}
            selectedId={selectedId}
            usedRounds={play.usedRounds}
            valueOf={valueOfCard}
          />

          <PlayActions
            compromised={game.compromised}
            confirmed={confirmed}
            error={
              error?.action === 'add' || error?.action === 'remove' ? error.message : undefined
            }
            hasSelection={!!selected}
            hostCheck={hostCheck}
            leadsWithStat={custom && iLead}
            leaveError={leaveError}
            leaving={leaving}
            locked={play.locked}
            onConfirmHost={() =>
              hostCheck &&
              send({ type: 'confirmPlayer', gameId: game.id, writerKey: hostCheck.writerKey })
            }
            onLeave={() => leave(game.id)}
            onReady={ready}
            onRejectHost={() =>
              hostCheck &&
              send({ type: 'rejectPlayer', gameId: game.id, writerKey: hostCheck.writerKey })
            }
            onUnselect={unselect}
            opponentName={opponentName}
            readyLabel={getReadyLabel(play.locked, custom && iLead, activeStat?.name)}
            waitingForLead={waitingForLead}
            waitingForOpponent={!play.opponentPicked}
            writable={game.writable}
          />
        </View>
      </ScrollView>
      {flight ? (
        <FlyingCard flight={flight} style={flightStyle} value={valueOfCard(flight)} />
      ) : null}
    </PlayBackground>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  content: {
    flexGrow: 1,
    gap: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
    paddingTop: rt.insets.top + theme.spacing.md,
    paddingBottom: theme.sizes.tabBar + theme.spacing.md
  },
  back: {
    paddingVertical: theme.spacing.xs
  },
  backText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSizes.md
  },
  muted: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.sm
  },
  bottom: {
    gap: theme.spacing.sm
  }
}))
