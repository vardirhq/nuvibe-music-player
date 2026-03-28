import { create } from 'zustand';

export type ThemeMode = 'dark' | 'light';
export type AccentColor = 'purple' | 'blue' | 'pink' | 'green' | 'orange' | 'red' | 'custom';

interface ThemeState {
  mode: ThemeMode;
  accentColor: AccentColor;
  customAccentColor: string;
  setMode: (mode: ThemeMode) => void;
  setAccentColor: (color: AccentColor) => void;
  setCustomAccentColor: (color: string) => void;
  hydrateTheme: (theme: { mode: ThemeMode; accentColor: AccentColor; customAccentColor: string }) => void;
  getAccentColorValue: () => string;
}

const accentColorMap: Record<AccentColor, string> = {
  purple: '#6366f1',
  blue: '#3b82f6',
  pink: '#ec4899',
  green: '#10b981',
  orange: '#f59e0b',
  red: '#ef4444',
  custom: '#6366f1', // Default, will be overridden
};

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: 'dark',
  accentColor: 'purple',
  customAccentColor: '#6366f1',
  setMode: (mode) => set({ mode }),
  setAccentColor: (color) => set({ accentColor: color }),
  setCustomAccentColor: (color) => set({ customAccentColor: color }),
  hydrateTheme: (theme) => set({
    mode: theme.mode,
    accentColor: theme.accentColor,
    customAccentColor: theme.customAccentColor,
  }),
  getAccentColorValue: () => {
    const { accentColor, customAccentColor } = get();
    return accentColor === 'custom' ? customAccentColor : accentColorMap[accentColor];
  },
}));
