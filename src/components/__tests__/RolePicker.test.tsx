import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render } from '@testing-library/react-native'

import { RolePicker } from '../RolePicker'

// Unistyles needs its native module, so the stylesheet is resolved against the real theme instead
jest.mock('react-native-unistyles', () => {
  const { theme } = require('../../styles/theme')
  return { StyleSheet: { create: (styles: (...args: unknown[]) => unknown) => styles(theme, {}) } }
})

describe('RolePicker', () => {
  it('lists both roles and marks the selected one', async () => {
    const screen = await render(<RolePicker onChange={jest.fn()} value='player' />)

    expect(screen.getByText('Can add cards and play')).toBeTruthy()
    expect(screen.getByText('Can only watch')).toBeTruthy()
    expect(screen.getByRole('radio', { name: /Player/ }).props.accessibilityState.checked).toBe(
      true
    )
    expect(screen.getByRole('radio', { name: /Viewer/ }).props.accessibilityState.checked).toBe(
      false
    )
  })

  it('reports the chosen role', async () => {
    const onChange = jest.fn()
    const screen = await render(<RolePicker onChange={onChange} value='player' />)

    await fireEvent.press(screen.getByText('Viewer'))

    expect(onChange).toHaveBeenCalledWith('viewer')
  })
})
