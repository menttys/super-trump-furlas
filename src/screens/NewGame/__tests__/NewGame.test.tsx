import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render } from '@testing-library/react-native'

import { NewGameRoutes } from '@/navigation/routes'

import { mockWorker, navigation } from '../../__tests__/helpers'
import { NewGame } from '../NewGame'

jest.mock('@/hooks/useWorker', () => ({ useWorker: jest.fn() }))

describe('NewGame', () => {
  it('creates the game and opens the invite', async () => {
    const send = mockWorker()
    const screen = await render(<NewGame />)

    await fireEvent.changeText(screen.getByPlaceholderText('Choose your game name'), ' Derby ')
    await fireEvent.changeText(screen.getByPlaceholderText('Pick your name on the game'), 'Ann')
    await fireEvent.changeText(screen.getByPlaceholderText('New stat, e.g. Passing'), 'Pace')
    await fireEvent.press(screen.getByText('+ Add'))
    await fireEvent.press(screen.getByText('↑ Higher wins'))
    await fireEvent.press(screen.getByText('Create game & invite'))

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'createGame',
        name: 'Derby',
        playerName: 'Ann',
        stats: [{ id: 'pace', name: 'Pace', lowerWins: true }]
      })
    )
    expect(navigation.navigate).toHaveBeenCalledWith(
      NewGameRoutes.INVITE,
      expect.objectContaining({ gameName: 'Derby', playerName: 'Ann' })
    )
  })

  it('rejects duplicate stats and stops offering Add at four', async () => {
    mockWorker()
    const screen = await render(<NewGame />)
    const input = () => screen.getByPlaceholderText('New stat, e.g. Passing')

    await fireEvent.changeText(input(), 'Pace')
    await fireEvent.press(screen.getByText('+ Add'))
    await fireEvent.changeText(input(), 'pace')
    await fireEvent.press(screen.getByText('+ Add'))
    expect(screen.getByText('That stat is already there')).toBeTruthy()

    for (const name of ['Shooting', 'Passing', 'Defending']) {
      await fireEvent.changeText(input(), name)
      await fireEvent.press(screen.getByText('+ Add'))
    }
    expect(screen.queryByPlaceholderText('New stat, e.g. Passing')).toBeNull()
    expect(screen.getByText('4 of 4 + Overall')).toBeTruthy()
  })

  it('does nothing until the names and a stat are filled', async () => {
    const send = mockWorker()
    const screen = await render(<NewGame />)

    await fireEvent.changeText(screen.getByPlaceholderText('Choose your game name'), 'Derby')
    await fireEvent.changeText(screen.getByPlaceholderText('Pick your name on the game'), 'Ann')
    await fireEvent.press(screen.getByText('Create game & invite'))

    expect(send).not.toHaveBeenCalled()
    expect(navigation.navigate).not.toHaveBeenCalled()
  })

  it('picks a saved deck from the sheet and starts the game from it', async () => {
    const send = mockWorker({
      templates: [
        {
          id: 'deck-1',
          name: 'Aviões',
          stats: [{ id: 'fuel', name: 'Fuel', lowerWins: false }],
          savedAt: 1,
          plays: 0,
          playedAt: 1,
          count: 10,
          cards: []
        }
      ]
    })
    const screen = await render(<NewGame />)

    await fireEvent.press(screen.getByText('Change'))
    await fireEvent.press(screen.getByText('Aviões'))
    expect(screen.getByText('10 cards · FUE · OVR')).toBeTruthy()

    await fireEvent.changeText(screen.getByPlaceholderText('Pick your name on the game'), 'Ann')
    await fireEvent.press(screen.getByText('Create game & invite'))

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'createGame', name: 'Aviões', templateId: 'deck-1' })
    )
  })
})
