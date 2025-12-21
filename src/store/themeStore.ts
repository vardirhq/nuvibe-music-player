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
  setMode: (mode) => {
    set({ mode });
    // Persist to localStorage
    localStorage.setItem('nuvibe-theme-mode', mode);
  },
  setAccentColor: (color) => {
    set({ accentColor: color });
    localStorage.setItem('nuvibe-theme-accent', color);
  },
  setCustomAccentColor: (color) => {
    set({ customAccentColor: color });
    localStorage.setItem('nuvibe-theme-custom', color);
  },
  getAccentColorValue: () => {
    const { accentColor, customAccentColor } = get();
    return accentColor === 'custom' ? customAccentColor : accentColorMap[accentColor];
  },
}));

// Load theme from localStorage on initialization
if (typeof window !== 'undefined') {
  const savedMode = localStorage.getItem('nuvibe-theme-mode') as ThemeMode | null;
  const savedAccent = localStorage.getItem('nuvibe-theme-accent') as AccentColor | null;
  const savedCustom = localStorage.getItem('nuvibe-theme-custom');
  
  if (savedMode) useThemeStore.getState().setMode(savedMode);
  if (savedAccent) useThemeStore.getState().setAccentColor(savedAccent);
  if (savedCustom) useThemeStore.getState().setCustomAccentColor(savedCustom);
}

