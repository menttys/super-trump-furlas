import { useEffect, useMemo, useRef } from 'react'
import { create } from 'zustand'

import { useWorker } from '@/hooks/useWorker'
import { secretKey, toPlayState } from '@/utils/play'
import type { Secrets } from '@/utils/play'

type SealState = {
  secrets: Secrets
  keep: (gameId: string, round: number, cardId: string, salt: string) => void
  forget: (gameId: string, round: number) => void
}

// The card and salt behind a published seal. They live in memory only: there is no storage module
// in this app, so a restart before the reveal loses them and that round cannot be revealed
export const useSeals = create<SealState>((set) => ({
  secrets: new Map(),
  keep: (gameId, round, cardId, salt) =>
    set(({ secrets }) => ({
      secrets: new Map(secrets).set(secretKey(gameId, round), { cardId, salt })
    })),
  forget: (gameId, round) =>
    set(({ secrets }) => {
      const next = new Map(secrets)
      next.delete(secretKey(gameId, round))
      return { secrets: next }
    })
}))

// Once both players are Ready each device publishes its own card and salt, so the reveal doesn't
// wait for anyone to open a screen
export function useAutoReveal() {
  const games = useWorker((state) => state.games)
  const send = useWorker((state) => state.send)
  const secrets = useSeals((state) => state.secrets)
  const sent = useRef(new Set<string>())

  const due = useMemo(
    () =>
      games
        .filter((game) => game.writable)
        .map((game) => ({ game, play: toPlayState(game, secrets) }))
        .filter(({ play }) => play.revealDue),
    [games, secrets]
  )

  useEffect(() => {
    for (const { game, play } of due) {
      const secret = secrets.get(secretKey(game.id, play.round))
      const key = `${game.id}/${play.revealKey}`
      if (!secret || sent.current.has(key)) continue
      sent.current.add(key)
      send({
        type: 'add',
        gameId: game.id,
        key: play.revealKey,
        value: JSON.stringify({ cardId: secret.cardId, salt: secret.salt })
      })
    }
  }, [due, secrets, send])
}
