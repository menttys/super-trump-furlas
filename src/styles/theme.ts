export const lightTheme = {
  colors: {
    gradientStart: '#21c437',
    gradientEnd: '#0e4f15',
    primary: '#008000',
    primaryActive: '#adff2f',
    onPrimary: '#fff',
    textShadow: 'rgba(0, 0, 0, 0.3)'
  },
  spacing: {
    sm: 12,
    md: 20,
    lg: 24
  },
  radii: {
    md: 8
  },
  borderWidths: {
    md: 2
  },
  fontSizes: {
    md: 18,
    xxl: 48
  },
  fontWeights: {
    bold: '700'
  }
} as const

export type AppTheme = typeof lightTheme
