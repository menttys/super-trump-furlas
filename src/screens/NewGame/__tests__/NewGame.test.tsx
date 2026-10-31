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
    await fireEvent.press(screen.getByText('Create game & invite'))

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'createGame', name: 'Derby', playerName: 'Ann' })
    )
    expect(navigation.navigate).toHaveBeenCalledWith(
      NewGameRoutes.INVITE,
      expect.objectContaining({ gameName: 'Derby', playerName: 'Ann' })
    )
  })

  it('does nothing until both names are filled', async () => {
    const send = mockWorker()
    const screen = await render(<NewGame />)

    await fireEvent.changeText(screen.getByPlaceholderText('Choose your game name'), 'Derby')
    await fireEvent.press(screen.getByText('Create game & invite'))

    expect(send).not.toHaveBeenCalled()
    expect(navigation.navigate).not.toHaveBeenCalled()
  })
})
