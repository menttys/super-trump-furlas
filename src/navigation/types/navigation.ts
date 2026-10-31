import { NewGameRoutes, RootRoutes, TabRoutes } from '../routes'

export type RootStackParamList = {
  [RootRoutes.TABS]: undefined
  [RootRoutes.CARD_FORM]: undefined
}

export type TabParamList = {
  [TabRoutes.HOME]: undefined
  [TabRoutes.NEW_GAME]: undefined
}

export type NewGameStackParamList = {
  [NewGameRoutes.NEW_GAME_FORM]: undefined
  [NewGameRoutes.CREATE_CARDS]: { gameName: string; playerName: string }
  [NewGameRoutes.INVITE]: { gameName: string; playerName: string; ref: string }
}
