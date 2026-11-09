import { theme } from '@/styles/theme'

// The big action button: orange while it can be used (lighter when pressed), muted otherwise
export function primaryButtonBackground(enabled: boolean, pressed: boolean) {
  if (!enabled) return theme.colors.surfaceRaised
  return pressed ? theme.colors.primaryActive : theme.colors.primary
}
