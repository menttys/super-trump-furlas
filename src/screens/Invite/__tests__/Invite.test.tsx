import { describe, expect, it, jest } from '@jest/globals'
import { act, fireEvent, render } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { Share } from 'react-native'

import { NewGameRoutes, RootRoutes, TabRoutes } from '@/navigation/routes'

import { makeGame, mockWorker, navigation, route, THEM } from '../../__tests__/helpers'
import { Invite } from '../Invite'

jest.mock('@/hooks/useWorker', () => ({ useWorker: jest.fn() }))
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }))

const LINK = 'pear://invite'
const ready = { invites: { 'ref-1': LINK }, gameIds: { 'ref-1': 'game-1' } }
const player = (confirmed: boolean, peerConfirmed = false) => ({
  writerKey: THEM,
  name: 'Bob',
  code: '1234',
  role: 'player' as const,
  confirmed,
  peerConfirmed
})

describe('Invite', () => {
  route.params = { ref: 'ref-1', gameName: 'Derby', playerName: 'Ann' }

  it('waits for the invite link', async () => {
    mockWorker()
    const screen = await render(<Invite />)

    expect(screen.getByLabelText('Creating invite…')).toBeTruthy()
  })

  it('shows the error when the invite fails', async () => {
    mockWorker({ error: { action: 'createGame', message: 'Nope' } })
    const screen = await render(<Invite />)

    expect(screen.getByText('Could not create invite')).toBeTruthy()
    expect(screen.getByText('Nope')).toBeTruthy()
  })

  it('shares the link', async () => {
    mockWorker(ready)
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' })
    const screen = await render(<Invite />)

    await fireEvent.press(screen.getByText('Share invite'))

    expect(share).toHaveBeenCalledWith({ message: LINK })
    share.mockRestore()
  })

  it('copies the link', async () => {
    jest.useFakeTimers()
    mockWorker(ready)
    const screen = await render(<Invite />)

    await fireEvent.press(screen.getByText('Copy'))

    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(LINK)
    expect(await screen.findByText('Copied')).toBeTruthy()

    await act(() => jest.advanceTimersByTime(2000))
    expect(screen.getByText('Copy')).toBeTruthy()
    jest.useRealTimers()
  })

  it('asks for a new invite when the role changes', async () => {
    const send = mockWorker(ready)
    const screen = await render(<Invite />)

    await fireEvent.press(screen.getByText('Viewer'))

    expect(send).toHaveBeenCalledWith({
      type: 'createInvite',
      ref: 'ref-1',
      gameId: 'game-1',
      role: 'viewer'
    })
  })

  it('confirms a player whose code matches', async () => {
    const send = mockWorker({ ...ready, games: [makeGame({ players: [player(false)] })] })
    const screen = await render(<Invite />)

    await fireEvent.press(screen.getByText('Codes match'))

    expect(send).toHaveBeenCalledWith({
      type: 'confirmPlayer',
      gameId: 'game-1',
      writerKey: THEM
    })
  })

  it('rejects a player whose code does not match', async () => {
    const send = mockWorker({ ...ready, games: [makeGame({ players: [player(false)] })] })
    const screen = await render(<Invite />)

    await fireEvent.press(screen.getByText('They don’t'))

    expect(send).toHaveBeenCalledWith({
      type: 'rejectPlayer',
      gameId: 'game-1',
      writerKey: THEM
    })
  })

  it('shows a confirmed player', async () => {
    mockWorker({ ...ready, games: [makeGame({ players: [player(true)] })] })
    const screen = await render(<Invite />)

    expect(screen.getByText('✓ Bob confirmed')).toBeTruthy()
    expect(screen.getByText('Waiting for Bob to check the code…')).toBeTruthy()
    expect(navigation.navigate).not.toHaveBeenCalled()
  })

  it('stays when only the guest has confirmed', async () => {
    mockWorker({ ...ready, games: [makeGame({ players: [player(false, true)] })] })
    await render(<Invite />)

    expect(navigation.navigate).not.toHaveBeenCalled()
  })

  it('opens the cards once, as soon as both sides have confirmed', async () => {
    mockWorker({ ...ready, games: [makeGame({ players: [player(true)] })] })
    const screen = await render(<Invite />)

    mockWorker({ ...ready, games: [makeGame({ players: [player(true, true)] })] })
    await screen.rerender(<Invite />)
    await screen.rerender(<Invite />)

    expect(navigation.navigate).toHaveBeenCalledTimes(1)
    expect(navigation.navigate).toHaveBeenCalledWith(RootRoutes.TABS, {
      screen: TabRoutes.NEW_GAME,
      params: { screen: NewGameRoutes.CREATE_CARDS, params: { gameId: 'game-1' } }
    })
  })

  it('opens the cards of the game', async () => {
    mockWorker(ready)
    const screen = await render(<Invite />)

    await fireEvent.press(screen.getByText('Add cards'))

    expect(navigation.navigate).toHaveBeenCalledWith(RootRoutes.TABS, {
      screen: TabRoutes.NEW_GAME,
      params: { screen: NewGameRoutes.CREATE_CARDS, params: { gameId: 'game-1' } }
    })
  })
})
