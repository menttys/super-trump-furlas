import { create } from 'zustand'

import type { Game } from '@/components/GameCard'

export const DECK_SIZE = 10
export const MAX_POINTS = 1000

export type DraftCard = {
  id: string
  name: string
  points: number
}

type GamesState = {
  games: Game[]
  draftCards: DraftCard[]
  addCard: (card: Omit<DraftCard, 'id'>) => void
  removeCard: (id: string) => void
  startGame: (name: string, playerName: string) => void
}

export const useGames = create<GamesState>((set) => ({
  games: [],
  draftCards: [],
  addCard: (card) =>
    set(({ draftCards }) =>
      draftCards.length >= DECK_SIZE
        ? {}
        : { draftCards: [...draftCards, { ...card, id: `${Date.now()}-${draftCards.length}` }] }
    ),
  removeCard: (id) =>
    set(({ draftCards }) => ({ draftCards: draftCards.filter((c) => c.id !== id) })),
  startGame: (name, playerName) =>
    set(({ games }) => ({
      games: [
        {
          id: `${Date.now()}`,
          name,
          opponent: '',
          detail: `${playerName} · Waiting for a friend`,
          score: `0/${DECK_SIZE}`,
          badge: 'none'
        },
        ...games
      ],
      draftCards: []
    }))
}))
