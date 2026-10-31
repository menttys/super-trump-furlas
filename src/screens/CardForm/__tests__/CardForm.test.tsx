import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render } from '@testing-library/react-native'

import { card, makeGame, mockWorker, navigation, route } from '../../__tests__/helpers'
import { CardForm } from '../CardForm'
import { DECK_SIZE } from '@/hooks/useGames'

jest.mock('@/hooks/useWorker', () => ({ useWorker: jest.fn() }))

const fill = async (screen: Awaited<ReturnType<typeof render>>) => {
  await fireEvent.changeText(screen.getByPlaceholderText('Card name'), 'Ace')
  await fireEvent.changeText(screen.getByPlaceholderText(/^0–/), '10')
  await fireEvent.press(screen.getByText('Add to deck'))
}

const sentRef = (send: jest.Mock) => (send.mock.calls[0][0] as { ref: string }).ref

describe('CardForm', () => {
  route.params = { gameId: 'game-1' }

  it('stays open until the add is confirmed', async () => {
    const send = mockWorker({ games: [makeGame()] })
    const screen = await render(<CardForm />)

    await fill(screen)

    expect(send).toHaveBeenCalledWith(expect.objectContaining({ type: 'add', gameId: 'game-1' }))
    expect(navigation.goBack).not.toHaveBeenCalled()
    expect(screen.getByText('Add to deck')).toBeTruthy()

    const ref = sentRef(send)
    mockWorker({ games: [makeGame()], results: { [ref]: { status: 'done', action: 'add' } } })
    await screen.rerender(<CardForm />)

    expect(navigation.goBack).toHaveBeenCalledTimes(1)
  })

  it('keeps what was typed and shows the error when the add fails', async () => {
    const send = mockWorker({ games: [makeGame()] })
    const screen = await render(<CardForm />)

    await fill(screen)
    mockWorker({
      games: [makeGame()],
      results: { [sentRef(send)]: { status: 'error', action: 'add', message: 'Disk full' } }
    })
    await screen.rerender(<CardForm />)

    expect(screen.getByText('Disk full')).toBeTruthy()
    expect(screen.getByDisplayValue('Ace')).toBeTruthy()
    expect(screen.getByDisplayValue('10')).toBeTruthy()
    expect(navigation.goBack).not.toHaveBeenCalled()
  })

  it('does not blame the opponent when its own card fills the deck', async () => {
    const almost = Array.from({ length: DECK_SIZE - 1 }, (_, i) => card(`${i}`, i))
    const game = makeGame({ entries: [...makeGame().entries, ...almost] as never })
    const send = mockWorker({ games: [game] })
    const screen = await render(<CardForm />)

    await fill(screen)
    const full = makeGame({ entries: [...game.entries, card('z', 1)] as never })
    mockWorker({
      games: [full],
      results: { [sentRef(send)]: { status: 'pending', action: 'add' } }
    })
    await screen.rerender(<CardForm />)

    expect(screen.queryByText(/your opponent added the last card/)).toBeNull()
  })
})
