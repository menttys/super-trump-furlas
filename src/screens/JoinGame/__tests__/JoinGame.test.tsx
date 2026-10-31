import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render } from '@testing-library/react-native'

import { NewGameRoutes, RootRoutes, TabRoutes } from '@/navigation/routes'

import { makeGame, mockWorker, navigation, ME, THEM } from '../../__tests__/helpers'
import { JoinGame } from '../JoinGame'

jest.mock('@/hooks/useWorker', () => ({ useWorker: jest.fn() }))
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }))

const self = (confirmed: boolean, peerConfirmed: boolean) => ({
  writerKey: ME,
  name: 'Bob',
  code: 'ABC',
  role: 'player' as const,
  confirmed,
  peerConfirmed
})
const joinedGame = (confirmed: boolean, peerConfirmed: boolean) =>
  makeGame({ hostKey: THEM, players: [self(confirmed, peerConfirmed)] })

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

  const joinAndShow = async (game: ReturnType<typeof makeGame>) => {
    mockWorker()
    const screen = await render(<JoinGame />)

    await fillForm(screen)
    await fireEvent.press(screen.getByText('Join game'))

    const send = mockWorker({ games: [game] })
    await screen.rerender(<JoinGame />)
    // The game's appearance sets the joined id, which shows on the next render
    await screen.rerender(<JoinGame />)
    return { screen, send }
  }

  it('checks the code on this screen once the game appears', async () => {
    const { screen, send } = await joinAndShow(joinedGame(false, false))

    expect(navigation.navigate).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByText('Codes match'))
    expect(send).toHaveBeenCalledWith({ type: 'confirmPlayer', gameId: 'game-1', writerKey: ME })
  })

  it('rejects the host when the code does not match', async () => {
    const { screen, send } = await joinAndShow(joinedGame(false, false))

    await fireEvent.press(screen.getByText('They don’t'))
    expect(send).toHaveBeenCalledWith({ type: 'rejectPlayer', gameId: 'game-1', writerKey: ME })
  })

  it('waits for the host after confirming', async () => {
    const { screen } = await joinAndShow(joinedGame(true, false))

    expect(screen.getByText('Waiting for the host to check the code…')).toBeTruthy()
    expect(navigation.navigate).not.toHaveBeenCalled()
  })

  it('stays put when only the host has confirmed', async () => {
    const { screen } = await joinAndShow(joinedGame(false, true))

    expect(screen.getByText('Codes match')).toBeTruthy()
    expect(navigation.navigate).not.toHaveBeenCalled()
  })

  it('opens the cards once both sides have confirmed', async () => {
    const { screen } = await joinAndShow(joinedGame(true, false))

    mockWorker({ games: [joinedGame(true, true)] })
    await screen.rerender(<JoinGame />)

    expect(navigation.navigate).toHaveBeenCalledWith(RootRoutes.TABS, {
      screen: TabRoutes.NEW_GAME,
      params: { screen: NewGameRoutes.CREATE_CARDS, params: { gameId: 'game-1' } }
    })
  })

  it('says so when the host removes this player', async () => {
    const { screen } = await joinAndShow(joinedGame(true, false))

    mockWorker({ games: [makeGame({ hostKey: THEM })] })
    await screen.rerender(<JoinGame />)

    expect(screen.getByText('The code was not confirmed by the host')).toBeTruthy()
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
