import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render } from '@testing-library/react-native'

import { RootRoutes } from '@/navigation/routes'

import { card, makeGame, mockWorker, navigation, route } from '../../__tests__/helpers'
import { CreateCards } from '../CreateCards'

jest.mock('@/hooks/useWorker', () => ({ useWorker: jest.fn() }))
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }))

const withCard = () => makeGame({ entries: [...makeGame().entries, card('a', 5)] as never })

describe('CreateCards', () => {
  route.params = { gameId: 'game-1' }

  it('shows a card as pending while it is removed, then the error if that fails', async () => {
    const send = mockWorker({ games: [withCard()] })
    const screen = await render(<CreateCards />)

    await fireEvent(screen.getByText('Card a'), 'longPress')
    const { ref } = send.mock.calls[0][0] as { ref: string }
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'remove', gameId: 'game-1', key: 'card:a' })
    )

    mockWorker({ games: [withCard()], results: { [ref]: { status: 'pending', action: 'remove' } } })
    await screen.rerender(<CreateCards />)
    expect(screen.getByText('Removing…')).toBeTruthy()

    mockWorker({
      games: [withCard()],
      results: { [ref]: { status: 'error', action: 'remove', message: 'Nope' } }
    })
    await screen.rerender(<CreateCards />)
    expect(screen.getByText('Card a')).toBeTruthy()
    expect(screen.getByText('Could not remove Card a: Nope')).toBeTruthy()
  })

  it('leaves a compromised game only once the worker confirms', async () => {
    const compromised = makeGame({ compromised: true })
    const send = mockWorker({ games: [compromised] })
    const { Alert } = require('react-native')
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((...args: unknown[]) => {
      const buttons = args[2] as { onPress?: () => void }[]
      buttons[1].onPress?.()
    })
    const screen = await render(<CreateCards />)

    await fireEvent.press(screen.getByText('Leave and delete'))
    const { ref } = send.mock.calls[0][0] as { ref: string }
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: 'leaveGame', ref }))
    expect(navigation.navigate).not.toHaveBeenCalled()

    mockWorker({
      games: [compromised],
      results: { [ref]: { status: 'error', action: 'leaveGame', message: 'Locked' } }
    })
    await screen.rerender(<CreateCards />)
    expect(screen.getByText('Could not leave this game: Locked')).toBeTruthy()
    expect(navigation.navigate).not.toHaveBeenCalled()

    mockWorker({ games: [], results: { [ref]: { status: 'done', action: 'leaveGame' } } })
    await screen.rerender(<CreateCards />)
    expect(navigation.navigate).toHaveBeenCalledWith(
      RootRoutes.TABS,
      expect.objectContaining({ screen: expect.anything() })
    )
    alert.mockRestore()
  })
})
