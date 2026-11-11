import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render } from '@testing-library/react-native'

import { GamesRoutes } from '@/navigation/routes'

import {
  card,
  entry,
  makeGame,
  mockWorker,
  navigation,
  pick,
  route,
  ME,
  THEM
} from '../../__tests__/helpers'
import { GameOver } from '../GameOver'

jest.mock('@/hooks/useWorker', () => ({ useWorker: jest.fn() }))
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }))

const gameWhere = (myCard: string, theirCard: string) =>
  makeGame({
    entries: [
      ...makeGame().entries,
      card('high', 10),
      card('low', 5),
      card('other-low', 5, THEM),
      pick(1, ME, myCard),
      pick(1, THEM, theirCard)
    ] as never
  })

describe('GameOver', () => {
  route.params = { gameId: 'game-1' }

  it('shows a win and the cards of each round', async () => {
    mockWorker({ games: [gameWhere('high', 'low')] })
    const screen = await render(<GameOver />)

    expect(screen.getByText('You win 1–0')).toBeTruthy()
    expect(screen.getByText('Derby')).toBeTruthy()
    expect(screen.getByText('R1')).toBeTruthy()
    expect(screen.getByText('Card high')).toBeTruthy()
    expect(screen.getByText('Card low')).toBeTruthy()
  })

  it('shows a loss', async () => {
    mockWorker({ games: [gameWhere('low', 'high')] })
    const screen = await render(<GameOver />)

    expect(screen.getByText('You lose 0–1')).toBeTruthy()
  })

  it('shows a draw', async () => {
    mockWorker({ games: [gameWhere('low', 'other-low')] })
    const screen = await render(<GameOver />)

    expect(screen.getByText('A draw, 0–0')).toBeTruthy()
  })

  it('goes back to the games list', async () => {
    mockWorker({ games: [gameWhere('high', 'low')] })
    const screen = await render(<GameOver />)

    await fireEvent.press(screen.getByLabelText('Back'))

    expect(navigation.popTo).toHaveBeenCalledWith(GamesRoutes.HOME)
  })

  it('says so when the game is missing', async () => {
    mockWorker()
    const screen = await render(<GameOver />)

    expect(screen.getByText('Game not found')).toBeTruthy()
  })

  it('starts a rematch that keeps the stats and my cards', async () => {
    const stats = [{ id: 'pace', name: 'Pace', lowerWins: false }]
    const game = makeGame({
      entries: [
        entry('game', { name: 'Derby', host: 'Ann', hostWriterKey: ME, stats }),
        card('mine', 7),
        card('theirs', 8, THEM)
      ] as never
    })
    const send = mockWorker({ games: [game] })
    const screen = await render(<GameOver />)

    await fireEvent.press(screen.getByLabelText('Rematch with this deck'))

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'createGame',
        name: 'Derby',
        playerName: 'Ann',
        stats,
        sourceGameId: 'game-1',
        deck: [expect.objectContaining({ id: 'mine' })]
      })
    )
  })
})
