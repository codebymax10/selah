export const Colors = {
  light: {
    background: '#FAF8F5',
    surface: '#FFFFFF',
    text: '#1A1814',
    textSecondary: '#8A8279',
    accent: '#C4834A',
    accentSubtle: '#F0E6D8',
    tabBarBg: 'rgba(250, 248, 245, 0.78)',
    tabBarSurface: '#FFFDF9',
    tabBarBorder: 'rgba(196, 131, 74, 0.16)',
    indicator: 'rgba(196, 131, 74, 0.18)',
    iconActive: '#C4834A',
    iconInactive: '#B0A99F',
  },
  dark: {
    background: '#141210',
    surface: '#1E1B18',
    text: '#F0EDE8',
    textSecondary: '#9E9891',
    accent: '#D4956A',
    accentSubtle: '#2A221A',
    tabBarBg: 'rgba(20, 18, 16, 0.80)',
    tabBarSurface: '#211D19',
    tabBarBorder: 'rgba(212, 149, 106, 0.16)',
    indicator: 'rgba(212, 149, 106, 0.18)',
    iconActive: '#D4956A',
    iconInactive: '#5C554F',
  },
} as const;

export type ColorScheme = keyof typeof Colors;
