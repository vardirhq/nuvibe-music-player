import { useThemeStore } from '../store/themeStore';

export function useThemeColors() {
  const { getAccentColorValue } = useThemeStore();
  const accentColor = getAccentColorValue();
  
  // Calculate lighter/darker variants
  const hex = accentColor.replace('#', '');
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);
  
  // Lighter variant (for hovers)
  const lighterR = Math.min(255, Math.floor(r + (255 - r) * 0.1));
  const lighterG = Math.min(255, Math.floor(g + (255 - g) * 0.1));
  const lighterB = Math.min(255, Math.floor(b + (255 - b) * 0.1));
  const lighterColor = `rgb(${lighterR}, ${lighterG}, ${lighterB})`;
  
  // Darker variant
  const darkerR = Math.floor(r * 0.85);
  const darkerG = Math.floor(g * 0.85);
  const darkerB = Math.floor(b * 0.85);
  const darkerColor = `rgb(${darkerR}, ${darkerG}, ${darkerB})`;
  
  return {
    accent: accentColor,
    accentLight: lighterColor,
    accentDark: darkerColor,
    accentRgb: `rgb(${r}, ${g}, ${b})`,
    accentRgba: (opacity: number) => `rgba(${r}, ${g}, ${b}, ${opacity})`,
  };
}

