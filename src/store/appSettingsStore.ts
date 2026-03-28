import { create } from 'zustand';
import {
  AppSettings,
  DeepPartial,
  clearArtworkCache,
  clearListeningHistory,
  getAppSettings,
  resetAppSettings,
  updateAppSettings,
} from '../api/tauriCommands';

interface AppSettingsState {
  settings: AppSettings | null;
  isLoaded: boolean;
  isSaving: boolean;
  loadSettings: () => Promise<AppSettings>;
  applySettings: (settings: AppSettings) => void;
  patchSettings: (patch: DeepPartial<AppSettings>) => Promise<AppSettings>;
  resetAllSettings: () => Promise<AppSettings>;
  clearArtwork: () => Promise<void>;
  clearHistory: () => Promise<void>;
}

export const useAppSettingsStore = create<AppSettingsState>((set) => ({
  settings: null,
  isLoaded: false,
  isSaving: false,
  loadSettings: async () => {
    let settings = await getAppSettings();

    if (typeof window !== 'undefined') {
      const savedMode = localStorage.getItem('nuvibe-theme-mode');
      const savedAccent = localStorage.getItem('nuvibe-theme-accent');
      const savedCustom = localStorage.getItem('nuvibe-theme-custom');

      if (
        (savedMode && settings.appearance.mode === 'dark') ||
        (savedAccent && settings.appearance.accent_color === 'purple') ||
        (savedCustom && settings.appearance.custom_accent_color === '#6366f1')
      ) {
        settings = await updateAppSettings({
          appearance: {
            mode: (savedMode as AppSettings['appearance']['mode'] | null) ?? settings.appearance.mode,
            accent_color: (savedAccent as AppSettings['appearance']['accent_color'] | null) ?? settings.appearance.accent_color,
            custom_accent_color: savedCustom ?? settings.appearance.custom_accent_color,
          },
        });
      }
    }

    set({ settings, isLoaded: true });
    return settings;
  },
  applySettings: (settings) => set({ settings, isLoaded: true }),
  patchSettings: async (patch) => {
    set({ isSaving: true });
    try {
      const settings = await updateAppSettings(patch);
      set({ settings, isLoaded: true, isSaving: false });
      return settings;
    } catch (error) {
      set({ isSaving: false });
      throw error;
    }
  },
  resetAllSettings: async () => {
    set({ isSaving: true });
    try {
      const settings = await resetAppSettings();
      set({ settings, isLoaded: true, isSaving: false });
      return settings;
    } catch (error) {
      set({ isSaving: false });
      throw error;
    }
  },
  clearArtwork: async () => {
    await clearArtworkCache();
  },
  clearHistory: async () => {
    await clearListeningHistory();
  },
}));
