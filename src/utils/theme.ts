import { useThemeStore } from '../store/themeStore';

export function useTheme() {
  const { mode, getAccentColorValue } = useThemeStore();
  const accentColor = getAccentColorValue();
  
  return {
    mode,
    accentColor,
    isDark: mode === 'dark',
    isLight: mode === 'light',
  };
}

// Helper to get CSS variable for accent color
export function getAccentColorCSS() {
  const { getAccentColorValue } = useThemeStore.getState();
  return getAccentColorValue();
}

