import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#221A15',
    background: '#FFF8F5',
    backgroundElement: '#FFFFFF',
    backgroundContainer: '#FBEBE3',
    backgroundSelected: '#EFE0D7',
    textSecondary: '#56423D',
    muted: '#6B5650',
    primary: '#7F2C15',
    primaryContainer: '#9E432A',
    onPrimary: '#FFFFFF',
    primaryMuted: '#FFDBD1',
    onPrimaryMuted: '#7E2B14',
    secondary: '#4F653E',
    secondaryContainer: '#4F653E',
    secondaryMuted: '#CFE8B7',
    onSecondaryMuted: '#384C29',
    accent: '#6C3A00',
    accentMuted: '#FFDCC1',
    border: '#DCC0BA',
    success: '#4F653E',
    warning: '#6C3A00',
    danger: '#BA1A1A',
    dangerMuted: '#FFDAD6',
  },
  dark: {
    text: '#FAF0EA',
    background: '#18120E',
    backgroundElement: '#241B16',
    backgroundContainer: '#31251F',
    backgroundSelected: '#3E2F27',
    textSecondary: '#D7C3BA',
    muted: '#BDA69C',
    primary: '#FFB5A1',
    primaryContainer: '#9E432A',
    onPrimary: '#FFFFFF',
    primaryMuted: '#522014',
    onPrimaryMuted: '#FFDBD1',
    secondary: '#B6CEA0',
    secondaryContainer: '#4F653E',
    secondaryMuted: '#2A3B1E',
    onSecondaryMuted: '#D2EABA',
    accent: '#FFB877',
    accentMuted: '#4A2800',
    border: '#4B3A32',
    success: '#B6CEA0',
    warning: '#FFB877',
    danger: '#FFB4AB',
    dangerMuted: '#5B1410',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const FontFamily = Platform.select({
  web: {
    regular: "'Plus Jakarta Sans', system-ui, sans-serif",
    medium: "'Plus Jakarta Sans', system-ui, sans-serif",
    semibold: "'Plus Jakarta Sans', system-ui, sans-serif",
    bold: "'Plus Jakarta Sans', system-ui, sans-serif",
    extrabold: "'Plus Jakarta Sans', system-ui, sans-serif",
  },
  default: {
    regular: 'PlusJakartaSans_400Regular',
    medium: 'PlusJakartaSans_500Medium',
    semibold: 'PlusJakartaSans_600SemiBold',
    bold: 'PlusJakartaSans_700Bold',
    extrabold: 'PlusJakartaSans_800ExtraBold',
  },
});

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    serif: 'Georgia, serif',
    rounded: "'Plus Jakarta Sans', system-ui, sans-serif",
    mono: 'ui-monospace, monospace',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 9999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
