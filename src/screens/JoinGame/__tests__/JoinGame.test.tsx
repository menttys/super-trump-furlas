import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render } from '@testing-library/react-native'

import { NewGameRoutes, RootRoutes, TabRoutes } from '@/navigation/routes'

import { makeGame, mockWorker, navigation } from '../../__tests__/helpers'
import { JoinGame } from '../JoinGame'

jest.mock('@/hooks/useWorker', () => ({ useWorker: jest.fn() }))
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }))

const fillForm = async (screen: Awaited<ReturnType<typeof render>>) => {
  await fireEvent.changeText(screen.getByPlaceholderText('Paste invite'), ' pear://invite ')
  await fireEvent.changeText(screen.getByPlaceholderText('Your name'), ' Bob ')
}

describe('JoinGame', () => {
  it('joins with the trimmed invite and name', async () => {
    const send = mockWorker()
    const screen = await render(<JoinGame />)

    await fillForm(screen)
    await fireEvent.press(screen.getByText('Join game'))

    expect(send).toHaveBeenCalledWith({
      type: 'join',
      invite: 'pear://invite',
      playerName: 'Bob'
    })
  })

  it('does nothing until both fields are filled', async () => {
    const send = mockWorker()
    const screen = await render(<JoinGame />)

    await fireEvent.changeText(screen.getByPlaceholderText('Paste invite'), 'pear://invite')
    await fireEvent.press(screen.getByText('Join game'))

    expect(send).not.toHaveBeenCalled()
  })

  it('opens the cards of the joined game once it appears', async () => {
    mockWorker()
    const screen = await render(<JoinGame />)

    await fillForm(screen)
    await fireEvent.press(screen.getByText('Join game'))
    expect(navigation.navigate).not.toHaveBeenCalled()

    mockWorker({ games: [makeGame()] })
    await screen.rerender(<JoinGame />)

    expect(navigation.navigate).toHaveBeenCalledWith(RootRoutes.TABS, {
      screen: TabRoutes.NEW_GAME,
      params: { screen: NewGameRoutes.CREATE_CARDS, params: { gameId: 'game-1' } }
    })
  })

  it('shows the error when joining fails', async () => {
    mockWorker()
    const screen = await render(<JoinGame />)

    await fillForm(screen)
    await fireEvent.press(screen.getByText('Join game'))

    mockWorker({ error: { action: 'join', message: 'Bad invite' } })
    await screen.rerender(<JoinGame />)

    expect(screen.getByText('Bad invite')).toBeTruthy()
  })

  it('shows progress while joining', async () => {
    mockWorker({ joining: true })
    const screen = await render(<JoinGame />)

    expect(screen.getByText('Joining…')).toBeTruthy()
  })
})
