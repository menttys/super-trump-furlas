import { NewGameRoutes, TabRoutes } from '../routes'

export type TabParamList = {
  [TabRoutes.HOME]: undefined
  [TabRoutes.NEW_GAME]: undefined
}

export type NewGameStackParamList = {
  [NewGameRoutes.NEW_GAME_FORM]: undefined
  [NewGameRoutes.INVITE]: { gameName: string; playerName: string }
}
