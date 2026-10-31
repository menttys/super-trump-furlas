import { GamesRoutes, NewGameRoutes, RootRoutes, TabRoutes } from '../routes'

export type RootStackParamList = {
  [RootRoutes.TABS]: undefined
  [RootRoutes.CARD_FORM]: undefined
}

export type TabParamList = {
  [TabRoutes.HOME]: undefined
  [TabRoutes.NEW_GAME]: undefined
}

export type GamesStackParamList = {
  [GamesRoutes.HOME]: undefined
  [GamesRoutes.PLAY]: { gameId: string }
  [GamesRoutes.REVEAL]: { gameId: string; round: number }
  [GamesRoutes.GAME_OVER]: { gameId: string }
}

export type NewGameStackParamList = {
  [NewGameRoutes.NEW_GAME_FORM]: undefined
  [NewGameRoutes.CREATE_CARDS]: { gameName: string; playerName: string }
  [NewGameRoutes.INVITE]: { gameName: string; playerName: string; ref: string }
}
