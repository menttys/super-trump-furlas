export const theme = {
  colors: {
    // Screen background: subtle top-to-bottom indigo gradient
    gradientStart: '#221E4A',
    gradientEnd: '#19163A',
    // Darker gradient behind bottom sheets / modals
    overlayStart: '#120F2A',
    overlayEnd: '#0D0B20',

    // Primary action (the "seal" orange)
    primary: '#FF6A3D',
    primaryActive: '#FF8A66',
    primarySoft: 'rgba(255, 106, 61, 0.14)',
    onPrimary: '#12102A',

    // Accents
    points: '#F5C451',
    onPoints: '#12102A',
    opponent: '#7FB3FF',
    onOpponent: '#12102A',

    // Game results
    win: '#5BD6A0',
    winSoft: 'rgba(91, 214, 160, 0.10)',
    winBorder: 'rgba(91, 214, 160, 0.40)',
    loss: '#FF8DB5',
    lossSoft: 'rgba(255, 122, 168, 0.10)',
    lossBorder: 'rgba(255, 122, 168, 0.40)',
    drawSoft: 'rgba(245, 196, 81, 0.10)',
    drawBorder: 'rgba(245, 196, 81, 0.40)',
    onResult: '#12102A',

    // Text
    text: '#F4F3FB',
    textSecondary: '#DCD9EE',
    textMuted: '#B0ACCC',
    textShadow: 'rgba(0, 0, 0, 0.3)',

    // Surfaces (translucent so the gradient shows through)
    surface: 'rgba(255, 255, 255, 0.06)',
    surfaceRaised: 'rgba(255, 255, 255, 0.09)',
    surfaceInset: 'rgba(0, 0, 0, 0.22)',
    input: '#12102A',
    tabBar: 'rgba(13, 11, 32, 0.72)',

    // Borders
    border: 'rgba(255, 255, 255, 0.12)',
    borderStrong: 'rgba(255, 255, 255, 0.22)',

    // Photo placeholder while a card's image is loading
    placeholder: '#2A2650',
    // Skeleton blocks drawn while data is still loading
    skeleton: 'rgba(255, 255, 255, 0.08)',
    // Thumbnail tiles of a saved deck, picked per card so each deck looks different
    deckTints: ['#4A3F8C', '#2E5C86', '#7A3E68', '#2E6E57', '#8A5B2A'],

    // Sync states
    syncSavedHere: '#B0ACCC',
    syncOpponentHas: '#7FB3FF',
    syncRevealed: '#F5C451'
  },
  spacing: {
    xs: 8,
    sm: 12,
    md: 20,
    lg: 24,
    xl: 32
  },
  radii: {
    sm: 10,
    md: 12,
    lg: 14,
    xl: 18,
    sheet: 24,
    pill: 999
  },
  borderWidths: {
    sm: 1,
    md: 2,
    lg: 3
  },
  fontSizes: {
    xs: 12,
    sm: 13,
    md: 16,
    lg: 20,
    xl: 28,
    xxl: 44
  },
  fontWeights: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700'
  },
  fonts: {
    display: 'SpaceGrotesk',
    body: 'Inter',
    mono: 'JetBrainsMono'
  },
  sizes: {
    touchTarget: 44,
    button: 56,
    input: 52,
    tabBar: 84
  }
} as const

export type AppTheme = typeof theme
