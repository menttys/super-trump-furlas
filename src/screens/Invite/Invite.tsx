import { useIsFocused, useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { StackNavigationProp } from '@react-navigation/stack'
import { LinearGradient } from 'expo-linear-gradient'
import * as Clipboard from 'expo-clipboard'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, Share, Text, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { CompromisedCard } from '@/components/CompromisedCard'
import { ConfirmCodeCard } from '@/components/ConfirmCodeCard'
import { RolePicker } from '@/components/RolePicker'
import { Skeleton } from '@/components/Skeleton'
import { useLeaveGame } from '@/hooks/useLeaveGame'
import { useWorker } from '@/hooks/useWorker'
import type { InviteRole } from '@/hooks/useWorker'
import { GamesRoutes, NewGameRoutes, RootRoutes, TabRoutes } from '@/navigation/routes'
import { isDeckLocked } from '@/utils/deck'
import { NewGameStackParamList, RootStackParamList } from '@/navigation/types/navigation'

const shorten = (value: string) =>
  value.length > 16 ? `${value.slice(0, 8)}…${value.slice(-7)}` : value

export function Invite() {
  const { theme } = useUnistyles()
  const { invites, gameIds, games, send, error: workerError } = useWorker()
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>()
  const { params } = useRoute<RouteProp<NewGameStackParamList, NewGameRoutes.INVITE>>()
  const [copied, setCopied] = useState(false)
  const [role, setRole] = useState<InviteRole>('player')

  const link = invites[params.ref]
  const gameId = gameIds[params.ref]
  const error = workerError?.action === 'createGame' ? workerError : null

  const game = games.find(({ id }) => id === gameId)
  const pending = game?.players.find(({ confirmed }) => !confirmed)
  const confirmedPlayer = game?.players.find(({ confirmed }) => confirmed)
  const bothConfirmed = !pending && !!confirmedPlayer?.peerConfirmed

  // The game exists once it has an id, so a new role needs a new invite from the worker
  const changeRole = (next: InviteRole) => {
    setRole(next)
    if (gameId) send({ type: 'createInvite', ref: params.ref, gameId, role: next })
  }

  const { leave, leaving, leaveError } = useLeaveGame(() =>
    navigation.navigate(RootRoutes.TABS, {
      screen: TabRoutes.HOME,
      params: { screen: GamesRoutes.HOME }
    })
  )

  const copy = async () => {
    if (!link) return
    await Clipboard.setStringAsync(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const addCards = () => {
    if (!gameId) return
    // A saved deck is already complete, so the game starts without creating cards
    if (game && isDeckLocked(game.entries)) {
      navigation.navigate(RootRoutes.TABS, {
        screen: TabRoutes.HOME,
        params: { screen: GamesRoutes.PLAY, params: { gameId }, initial: false }
      })
      return
    }
    navigation.navigate(RootRoutes.TABS, {
      screen: TabRoutes.NEW_GAME,
      params: { screen: NewGameRoutes.CREATE_CARDS, params: { gameId } }
    })
  }

  // Moves on only once, so going back from the cards doesn't bounce straight to them again
  const focused = useIsFocused()
  const movedOn = useRef(false)
  useEffect(() => {
    if (!bothConfirmed || !focused || movedOn.current) return
    movedOn.current = true
    addCards()
  })

  const share = () => {
    if (link) Share.share({ message: link })
  }

  return (
    <LinearGradient
      colors={[theme.colors.gradientStart, theme.colors.gradientEnd]}
      end={{ x: 1, y: 1 }}
      start={{ x: 0, y: 0 }}
      style={styles.container}
    >
      <StatusBar style='light' />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps='handled'
        showsVerticalScrollIndicator={false}
      >
        <Pressable onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.title}>Invite your opponent</Text>
        <Text style={styles.subtitle}>
          {params.playerName}, send this link to a friend to join “{params.gameName}”.
        </Text>
        <Text style={styles.sectionLabel}>They join as</Text>
        <RolePicker onChange={changeRole} value={role} />

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Invite link</Text>
          {link || error ? (
            <Text selectable style={styles.link}>
              {link ? shorten(link) : 'Could not create invite'}
            </Text>
          ) : (
            <View accessibilityLabel='Creating invite…' style={styles.linkLoading}>
              <Skeleton height={20} width='70%' />
            </View>
          )}
          {error && <Text style={styles.error}>{error.message}</Text>}
          <View style={styles.row}>
            <Pressable
              disabled={!link}
              onPress={share}
              style={({ pressed }) => [styles.primary(pressed), !link && styles.disabled]}
            >
              <Text style={styles.primaryText}>Share invite</Text>
            </Pressable>
            <Pressable
              disabled={!link}
              onPress={copy}
              style={[styles.secondary, !link && styles.disabled]}
            >
              <Text style={styles.secondaryText}>{copied ? 'Copied' : 'Copy'}</Text>
            </Pressable>
          </View>
        </View>

        {game?.compromised ? (
          <CompromisedCard
            error={leaveError}
            leaving={leaving}
            onLeave={() => gameId && leave(gameId)}
          />
        ) : pending ? (
          <ConfirmCodeCard
            code={pending.code}
            name={pending.name}
            onMatch={() =>
              gameId && send({ type: 'confirmPlayer', gameId, writerKey: pending.writerKey })
            }
            onMismatch={() =>
              gameId && send({ type: 'rejectPlayer', gameId, writerKey: pending.writerKey })
            }
          />
        ) : confirmedPlayer ? (
          <>
            <Text style={styles.confirmed}>✓ {confirmedPlayer.name} confirmed</Text>
            {!confirmedPlayer.peerConfirmed && (
              <Text style={styles.waiting}>
                Waiting for {confirmedPlayer.name} to check the code…
              </Text>
            )}
          </>
        ) : null}

        <Pressable
          disabled={!gameId}
          onPress={addCards}
          style={({ pressed }) => [
            styles.primary(pressed),
            styles.footer,
            !gameId && styles.disabled
          ]}
        >
          <Text style={styles.primaryText}>Add cards</Text>
        </Pressable>
      </ScrollView>
    </LinearGradient>
  )
}

const styles = StyleSheet.create((theme, rt) => ({
  container: {
    flex: 1
  },
  content: {
    flexGrow: 1,
    padding: theme.spacing.md,
    paddingTop: rt.insets.top + theme.spacing.md
  },
  back: {
    alignSelf: 'flex-start',
    paddingVertical: theme.spacing.xs
  },
  backText: {
    color: theme.colors.textSecondary,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md
  },
  title: {
    marginTop: theme.spacing.md,
    color: theme.colors.text,
    fontFamily: theme.fonts.display,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold
  },
  subtitle: {
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.md,
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md
  },
  sectionLabel: {
    marginBottom: theme.spacing.xs,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  confirmed: {
    marginTop: theme.spacing.xs,
    color: theme.colors.win,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md
  },
  waiting: {
    marginTop: theme.spacing.xs,
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm
  },
  card: {
    marginVertical: theme.spacing.sm,
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.surface
  },
  cardLabel: {
    color: theme.colors.textMuted,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.sm
  },
  // Holds the link's line height so the card doesn't grow when the link arrives
  linkLoading: {
    height: 24,
    justifyContent: 'center'
  },
  link: {
    color: theme.colors.text,
    fontFamily: theme.fonts.mono,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  error: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.sm
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
    marginTop: theme.spacing.xs
  },
  primary: (pressed: boolean) => ({
    flex: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderRadius: theme.radii.lg,
    backgroundColor: pressed ? theme.colors.primaryActive : theme.colors.primary
  }),
  primaryText: {
    color: theme.colors.onPrimary,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold
  },
  secondary: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: theme.sizes.button,
    borderWidth: theme.borderWidths.sm,
    borderColor: theme.colors.borderStrong,
    borderRadius: theme.radii.lg
  },
  secondaryText: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold
  },
  spacer: {
    flexGrow: 1,
    minHeight: theme.spacing.md
  },
  footer: {
    flex: 0,
    marginBottom: rt.insets.bottom + theme.sizes.tabBar
  },
  disabled: {
    opacity: 0.5
  }
}))
