import { useEffect } from 'react';
import { useThemeStore } from '../store/themeStore';
import { useAppSettingsStore } from '../store/appSettingsStore';

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { mode, getAccentColorValue } = useThemeStore();
  const settings = useAppSettingsStore((state) => state.settings);
  const accentColor = getAccentColorValue();

  useEffect(() => {
    // Apply theme to document root
    const root = document.documentElement;
    
    // Set accent color CSS variable
    root.style.setProperty('--accent-color', accentColor);
    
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
    root.style.setProperty('--accent-color-light', lighterColor);
    
    // Darker variant
    const darkerR = Math.floor(r * 0.85);
    const darkerG = Math.floor(g * 0.85);
    const darkerB = Math.floor(b * 0.85);
    const darkerColor = `rgb(${darkerR}, ${darkerG}, ${darkerB})`;
    root.style.setProperty('--accent-color-dark', darkerColor);
    
    // Also set as RGB values for easier use
    root.style.setProperty('--accent-r', r.toString());
    root.style.setProperty('--accent-g', g.toString());
    root.style.setProperty('--accent-b', b.toString());
    
    // Apply theme mode
    if (mode === 'light') {
      root.classList.add('light-theme');
      root.classList.remove('dark-theme');
    } else {
      root.classList.add('dark-theme');
      root.classList.remove('light-theme');
    }

    root.dataset.fontScale = settings?.appearance.font_scale ?? 'default';
    root.dataset.shellDensity = settings?.appearance.shell_density ?? 'default';
    
    console.log('[ThemeProvider] Applied theme:', { mode, accentColor });
  }, [mode, accentColor, settings?.appearance.font_scale, settings?.appearance.shell_density]);

  return <>{children}</>;
}
