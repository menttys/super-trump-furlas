import { describe, expect, it, jest } from '@jest/globals'
import { Alert } from 'react-native'
import { fireEvent, render } from '@testing-library/react-native'

import { DECK_SIZE } from '@/hooks/useGames'
import { GamesRoutes, RootRoutes } from '@/navigation/routes'

import { card, makeGame, mockWorker, navigation, pick, ME, THEM } from '../../__tests__/helpers'
import { Home } from '../Home'

const cards = Array.from({ length: DECK_SIZE }, (_, i) => card(`${i}`, 10 + i))
const rounds = cards.flatMap((_, i) => [pick(i + 1, ME, `${i}`), pick(i + 1, THEM, `${i}`)])
const gameWith = (...extra: object[]) =>
  makeGame({ entries: [...makeGame().entries, ...cards, ...extra] as never })

jest.mock('@/hooks/useWorker', () => ({ useWorker: jest.fn() }))
jest.mock('react-native-gesture-handler', () => ({
  GestureHandlerRootView: require('react-native').View
}))
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const { View } = require('react-native')
  return {
    __esModule: true,
    default: ({ children, renderRightActions }: any) => (
      <View>
        {children}
        {renderRightActions({ value: 1 })}
      </View>
    )
  }
})

describe('Home', () => {
  it('opens a game in progress', async () => {
    mockWorker({ games: [gameWith()] })
    const screen = await render(<Home />)

    await fireEvent.press(screen.getByText('Derby'))

    expect(navigation.navigate).toHaveBeenCalledWith(GamesRoutes.PLAY, { gameId: 'game-1' })
  })

  it('opens the results of a finished game', async () => {
    mockWorker({ games: [gameWith(...rounds)] })
    const screen = await render(<Home />)

    await fireEvent.press(screen.getByText('Derby'))

    expect(navigation.navigate).toHaveBeenCalledWith(GamesRoutes.GAME_OVER, { gameId: 'game-1' })
  })

  it('deletes a game for good after confirming', async () => {
    const send = mockWorker({ games: [gameWith()] })
    const alert = jest.spyOn(Alert, 'alert')
    const screen = await render(<Home />)

    await fireEvent.press(screen.getByLabelText('Delete game'))
    const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[]
    buttons.find((b) => b.text === 'Delete')?.onPress?.()

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'leaveGame', gameId: 'game-1' })
    )
  })

  it('shows the skeleton, not the games, until every game has loaded', async () => {
    mockWorker({ games: [gameWith()], ready: false })
    const screen = await render(<Home />)

    expect(screen.getByText('Opening your games on this phone…')).toBeTruthy()
    expect(screen.queryByText('Derby')).toBeNull()
    expect(screen.queryByText('No games yet. Start one from New game.')).toBeNull()
  })

  it('shows every game at once when loading ends', async () => {
    mockWorker({ games: [gameWith()], ready: false })
    const screen = await render(<Home />)

    mockWorker({ games: [gameWith()], ready: true })
    await screen.rerender(<Home />)

    expect(screen.getByText('Derby')).toBeTruthy()
    expect(screen.queryByText('Opening your games on this phone…')).toBeNull()
  })

  it('says there are no games only once loading ends', async () => {
    mockWorker()
    const screen = await render(<Home />)

    expect(screen.getByText('No games yet. Start one from New game.')).toBeTruthy()
  })

  it('opens the join screen', async () => {
    mockWorker()
    const screen = await render(<Home />)

    await fireEvent.press(screen.getByLabelText('Join with an invite'))

    expect(navigation.navigate).toHaveBeenCalledWith(RootRoutes.JOIN_GAME)
  })

  it('applies a ready update', async () => {
    const send = mockWorker({ update: { status: 'updated' } })
    const screen = await render(<Home />)

    await fireEvent.press(screen.getByText('Apply update'))

    expect(send).toHaveBeenCalledWith({ type: 'applyUpdate' })
  })
})
