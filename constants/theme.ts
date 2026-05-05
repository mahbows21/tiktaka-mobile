import { Platform } from 'react-native';

// Your Waymaker custom palette
const palette = {
  primary: '#007AFF',
  success: '#34C759',
  danger: '#FF3B30',
  background: '#F0F4F8',
  white: '#FFFFFF',
  black: '#000000',
  folderMini: '#FF4757',
  folderSmall: '#FFA502',
  cellDark: '#E3E3E0',
  cellHighlight: '#FFF7D6',
  borderGlow: '#FFC107',
  borderGray: '#888888',
};

// Expo default boilerplate
const tintColorLight = '#0a7ea4';
const tintColorDark = '#fff';

export const Colors = {
  // This allows you to use Colors.folderMini anywhere in your app
  ...palette,

  // This keeps Expo's light/dark mode routing intact for standard UI elements
  light: {
    text: '#11181C',
    background: '#fff',
    tint: tintColorLight,
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
  },
};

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
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});