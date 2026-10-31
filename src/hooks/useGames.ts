import { create } from 'zustand'

export const DECK_SIZE = 3 // TODO: debug only, restore to 10
export const MAX_POINTS = 1000

export type DraftCard = {
  id: string
  name: string
  points: number
}

type GamesState = {
  draftCards: DraftCard[]
  addCard: (card: Omit<DraftCard, 'id'>) => void
  removeCard: (id: string) => void
  clearDraft: () => void
}

export const useGames = create<GamesState>((set) => ({
  draftCards: [],
  addCard: (card) =>
    set(({ draftCards }) =>
      draftCards.length >= DECK_SIZE
        ? {}
        : { draftCards: [...draftCards, { ...card, id: `${Date.now()}-${draftCards.length}` }] }
    ),
  removeCard: (id) =>
    set(({ draftCards }) => ({ draftCards: draftCards.filter((c) => c.id !== id) })),
  clearDraft: () => set({ draftCards: [] })
}))
