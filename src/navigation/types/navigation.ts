import type { NavigatorScreenParams } from '@react-navigation/native'

import { GamesRoutes, JoinGameRoutes, NewGameRoutes, RootRoutes, TabRoutes } from '../routes'

export type RootStackParamList = {
  [RootRoutes.TABS]: NavigatorScreenParams<TabParamList> | undefined
  [RootRoutes.CARD_FORM]: { gameId: string }
  [RootRoutes.JOIN_GAME]: undefined
}

export type TabParamList = {
  [TabRoutes.HOME]: NavigatorScreenParams<GamesStackParamList> | undefined
  [TabRoutes.NEW_GAME]: NavigatorScreenParams<NewGameStackParamList> | undefined
}

export type GamesStackParamList = {
  [GamesRoutes.HOME]: undefined
  [GamesRoutes.PLAY]: { gameId: string }
  [GamesRoutes.REVEAL]: { gameId: string; round: number }
  [GamesRoutes.GAME_OVER]: { gameId: string }
}

export type NewGameStackParamList = {
  [NewGameRoutes.NEW_GAME_FORM]: undefined
  [NewGameRoutes.CREATE_CARDS]: { gameId: string }
  [NewGameRoutes.INVITE]: { gameName: string; playerName: string; ref: string }
}

export type JoinGameStackParamList = {
  [JoinGameRoutes.JOIN_GAME_FORM]: undefined
}
