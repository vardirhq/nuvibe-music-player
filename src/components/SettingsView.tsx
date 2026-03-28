import { useState, useEffect, type ComponentType, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLibraryStore } from '../store/libraryStore';
import { useThemeStore } from '../store/themeStore';
import { useAppSettingsStore } from '../store/appSettingsStore';
import { useThemeColors } from '../hooks/useThemeColors';
import {
  AppSettings,
  DeepPartial,
  getLibraryFolders,
  getTracks,
  addLibraryFolder,
  removeLibraryFolder,
  scanLibrary,
  ScanProgress,
  ScanSummary,
} from '../api/tauriCommands';
import {
  FolderOpen,
  RefreshCw,
  CheckCircle,
  XCircle,
  AlertCircle,
  Palette,
  Moon,
  Sun,
  Library,
  Radio,
  Sparkles,
  Monitor,
  Cpu,
  Trash2,
} from 'lucide-react';
import { electronAPI } from '../api/electronAPI';
import Modal from './Modal';
import CustomSelect from './CustomSelect';

type SettingsTab = 'appearance' | 'playback' | 'library' | 'collection' | 'window' | 'advanced';

export default function SettingsView() {
  const { setLibraryFolders, setTracks, isScanning, setIsScanning } = useLibraryStore();
  const { mode, accentColor, customAccentColor, setMode, setAccentColor, setCustomAccentColor } = useThemeStore();
  const { settings, isLoaded, patchSettings, resetAllSettings, clearArtwork, clearHistory } = useAppSettingsStore();
  const themeColors = useThemeColors();
  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');
  const [selectedFolders, setSelectedFolders] = useState<string[]>([]);
  const [scanProgress, setScanProgress] = useState<ScanProgress | null>(null);
  const [lastScanSummary, setLastScanSummary] = useState<ScanSummary | null>(null);
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    type: 'success' | 'error' | 'info';
    title: string;
    message: string;
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: '',
  });

  useEffect(() => {
    void loadLibraryFolders();
    const savedSummary = localStorage.getItem('nuvibe:lastScanSummary');
    if (savedSummary) {
      try {
        setLastScanSummary(JSON.parse(savedSummary) as ScanSummary);
      } catch (error) {
        console.error('Failed to parse last scan summary:', error);
      }
    }
  }, []);

  useEffect(() => {
    if (!window.electronAPI?.onScanProgress) {
      return;
    }

    const unsubscribe = window.electronAPI.onScanProgress((progress) => {
      setScanProgress(progress);
    });

    return unsubscribe;
  }, []);

  async function loadLibraryFolders() {
    try {
      const folders = await getLibraryFolders();
      setSelectedFolders(folders);
      setLibraryFolders(folders);
    } catch (error) {
      console.error('Failed to load library folders:', error);
    }
  }

  const showModal = (type: 'success' | 'error' | 'info', title: string, message: string) => {
    setModalState({ isOpen: true, type, title, message });
  };

  const closeModal = () => {
    setModalState((state) => ({ ...state, isOpen: false }));
  };

  const updateSettings = async (patch: DeepPartial<AppSettings>) => {
    try {
      await patchSettings(patch);
    } catch (error) {
      console.error('Failed to update settings:', error);
      showModal('error', 'Settings Error', 'Failed to save settings. Please try again.');
    }
  };

  const handleAddFolder = async () => {
    try {
      const selected = await electronAPI.openFolderDialog();

      if (selected) {
        if (selectedFolders.includes(selected)) {
          showModal('info', 'Folder Already Added', 'This folder is already in your library.');
          return;
        }

        const newFolders = [...selectedFolders, selected];
        setSelectedFolders(newFolders);
        setLibraryFolders(newFolders);
        await addLibraryFolder(selected);
      }
    } catch (error) {
      console.error('Failed to select folder:', error);
      showModal('error', 'Folder Error', 'Failed to add folder. Please try again.');
    }
  };

  const handleRemoveFolder = async (folder: string) => {
    const newFolders = selectedFolders.filter((f) => f !== folder);
    setSelectedFolders(newFolders);
    setLibraryFolders(newFolders);
    await removeLibraryFolder(folder);
  };

  const handleScanLibrary = async () => {
    if (selectedFolders.length === 0) {
      showModal('info', 'No Folders', 'Please add at least one music folder before scanning.');
      return;
    }

    setIsScanning(true);
    setScanProgress(null);
    try {
      const summary = await scanLibrary(selectedFolders);
      const tracks = await getTracks();
      setTracks(tracks);
      setLastScanSummary(summary);
      localStorage.setItem('nuvibe:lastScanSummary', JSON.stringify(summary));
      showModal(
        'success',
        'Scan Complete',
        `Processed ${summary.processed_files} files. Imported ${summary.imported_tracks}, skipped ${summary.skipped_tracks}, removed ${summary.removed_tracks}, failed ${summary.failed_files}.`
      );
    } catch (error) {
      console.error('Failed to scan library:', error);
      showModal('error', 'Scan Failed', 'Failed to scan library. Check console for details.');
    } finally {
      setScanProgress(null);
      setIsScanning(false);
    }
  };

  const handleThemeMode = async (nextMode: 'dark' | 'light') => {
    setMode(nextMode);
    await updateSettings({
      appearance: {
        mode: nextMode,
      },
    });
  };

  const handleAccent = async (nextAccent: AppSettings['appearance']['accent_color']) => {
    setAccentColor(nextAccent);
    await updateSettings({
      appearance: {
        accent_color: nextAccent,
      },
    });
  };

  const handleCustomAccent = async (color: string) => {
    setCustomAccentColor(color);
    await updateSettings({
      appearance: {
        accent_color: 'custom',
        custom_accent_color: color,
      },
    });
  };

  const handleResetAll = async () => {
    try {
      const next = await resetAllSettings();
      setMode(next.appearance.mode);
      setAccentColor(next.appearance.accent_color);
      setCustomAccentColor(next.appearance.custom_accent_color);
      showModal('success', 'Settings Reset', 'All settings have been restored to their defaults.');
    } catch (error) {
      console.error('Failed to reset settings:', error);
      showModal('error', 'Reset Failed', 'Could not reset settings.');
    }
  };

  const handleClearArtworkCache = async () => {
    try {
      await clearArtwork();
      showModal('success', 'Artwork Cache Cleared', 'Stored artwork thumbnails have been removed.');
    } catch (error) {
      console.error('Failed to clear artwork cache:', error);
      showModal('error', 'Cache Error', 'Failed to clear the artwork cache.');
    }
  };

  const handleClearHistory = async () => {
    try {
      await clearHistory();
      showModal('success', 'History Cleared', 'Listening history has been removed from your collection memory.');
    } catch (error) {
      console.error('Failed to clear listening history:', error);
      showModal('error', 'History Error', 'Failed to clear listening history.');
    }
  };

  if (!settings || !isLoaded) {
    return (
      <div className="h-full flex items-center justify-center theme-text-secondary">
        Loading settings...
      </div>
    );
  }

  const tabs: Array<{ id: SettingsTab; label: string; icon: ComponentType<{ size?: number | string }>; blurb: string }> = [
    { id: 'appearance', label: 'Appearance', icon: Palette, blurb: 'Theme, motion, and shell feel.' },
    { id: 'playback', label: 'Playback', icon: Radio, blurb: 'Transport defaults and listening behavior.' },
    { id: 'library', label: 'Library', icon: Library, blurb: 'Scan rules and browsing defaults.' },
    { id: 'collection', label: 'Collection', icon: Sparkles, blurb: 'Memory and private listening history.' },
    { id: 'window', label: 'Window', icon: Monitor, blurb: 'Startup and shell behavior.' },
    { id: 'advanced', label: 'Advanced', icon: Cpu, blurb: 'Performance, lyrics, and cleanup.' },
  ];

  return (
    <div className="h-full flex flex-col">
      <div className="p-8 theme-page-header">
        <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
          <h2 className="text-4xl font-bold mb-2 tracking-tight">Settings</h2>
          <p className="text-sm theme-text-tertiary">Tune the room, not just the chrome.</p>
        </motion.div>
      </div>

      <div className="flex-1 min-h-0 flex">
        <aside className="w-72 p-5 overflow-auto border-r theme-divider">
          <div className="space-y-2">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-all ${
                    isActive
                      ? 'theme-text-primary'
                      : 'theme-text-secondary hover:text-[color:var(--text-primary)]'
                    }`}
                    style={{
                      border: '1px solid var(--panel-border)',
                      backgroundColor: isActive ? 'var(--panel-elevated)' : 'var(--panel-muted)',
                    }}
                  >
                  <div className="flex items-center gap-3 mb-2">
                    <Icon size={18} />
                    <span className="font-medium">{tab.label}</span>
                  </div>
                  <p className="text-xs theme-text-tertiary leading-relaxed">{tab.blurb}</p>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="flex-1 overflow-auto p-8">
          <div className="max-w-4xl space-y-8">
            {activeTab === 'appearance' && (
              <>
                <SettingsCard title="Theme Mode" description="Choose the room lighting and color voice.">
                  <div className="grid grid-cols-2 gap-3">
                    <ActionButton active={mode === 'dark'} onClick={() => void handleThemeMode('dark')}>
                      <Moon size={18} />
                      Dark
                    </ActionButton>
                    <ActionButton active={mode === 'light'} onClick={() => void handleThemeMode('light')}>
                      <Sun size={18} />
                      Light
                    </ActionButton>
                  </div>
                </SettingsCard>

                <SettingsCard title="Accent Color" description="This drives transport emphasis, highlights, and playback energy.">
                  <div className="grid grid-cols-7 gap-3">
                    {(['purple', 'blue', 'pink', 'green', 'orange', 'red'] as const).map((color) => (
                      <button
                        key={color}
                        onClick={() => void handleAccent(color)}
                        className={`h-12 rounded-xl border-2 transition-all ${accentColor === color ? 'scale-105' : ''}`}
                        style={{
                          borderColor: accentColor === color ? 'var(--text-primary)' : 'var(--panel-border)',
                          backgroundColor: color === 'purple' ? '#6366f1' :
                            color === 'blue' ? '#3b82f6' :
                            color === 'pink' ? '#ec4899' :
                            color === 'green' ? '#10b981' :
                            color === 'orange' ? '#f59e0b' :
                            '#ef4444',
                        }}
                      />
                    ))}
                    <button
                      onClick={() => void handleAccent('custom')}
                      className={`h-12 rounded-xl border-2 flex items-center justify-center ${accentColor === 'custom' ? 'scale-105' : ''}`}
                      style={{ backgroundColor: customAccentColor, borderColor: accentColor === 'custom' ? 'var(--text-primary)' : 'var(--panel-border)' }}
                    >
                      <Palette size={18} className="theme-text-primary" />
                    </button>
                  </div>
                  {accentColor === 'custom' && (
                    <div className="mt-4">
                      <input
                        type="color"
                        value={customAccentColor}
                        onChange={(event) => void handleCustomAccent(event.target.value)}
                        className="w-full h-12 rounded-xl cursor-pointer"
                      />
                    </div>
                  )}
                </SettingsCard>

                <SettingsCard title="Layout Feel" description="Adjust the density and reading rhythm of the app shell.">
                  <div className="grid gap-5 md:grid-cols-3">
                    <SelectField
                      label="Font scale"
                      value={settings.appearance.font_scale}
                      onChange={(value) => void updateSettings({ appearance: { font_scale: value as AppSettings['appearance']['font_scale'] } })}
                      options={[
                        { value: 'compact', label: 'Compact' },
                        { value: 'default', label: 'Default' },
                        { value: 'relaxed', label: 'Relaxed' },
                      ]}
                    />
                    <SelectField
                      label="Shell density"
                      value={settings.appearance.shell_density}
                      onChange={(value) => void updateSettings({ appearance: { shell_density: value as AppSettings['appearance']['shell_density'] } })}
                      options={[
                        { value: 'compact', label: 'Compact' },
                        { value: 'default', label: 'Default' },
                        { value: 'spacious', label: 'Spacious' },
                      ]}
                    />
                    <SelectField
                      label="Reduce motion"
                      value={settings.appearance.reduce_motion}
                      onChange={(value) => void updateSettings({ appearance: { reduce_motion: value as AppSettings['appearance']['reduce_motion'] } })}
                      options={[
                        { value: 'system', label: 'Follow system' },
                        { value: 'off', label: 'Off' },
                        { value: 'on', label: 'Always reduce' },
                      ]}
                    />
                  </div>
                </SettingsCard>
              </>
            )}

            {activeTab === 'playback' && (
              <>
                <SettingsCard title="Playback Defaults" description="Set how Nuvibe should feel before the first track starts.">
                  <div className="grid gap-5 md:grid-cols-2">
                    <RangeField
                      label="Startup volume"
                      value={settings.playback.startup_volume}
                      min={0}
                      max={100}
                      suffix="%"
                      onChange={(value) => void updateSettings({ playback: { startup_volume: value } })}
                    />
                    <ToggleRow
                      label="Remember last volume"
                      description="Reuse the previous listening level instead of the startup volume."
                      checked={settings.playback.remember_last_volume}
                      onChange={(checked) => void updateSettings({ playback: { remember_last_volume: checked } })}
                    />
                    <SelectField
                      label="Default repeat"
                      value={settings.playback.default_repeat}
                      onChange={(value) => void updateSettings({ playback: { default_repeat: value as AppSettings['playback']['default_repeat'] } })}
                      options={[
                        { value: 'off', label: 'Off' },
                        { value: 'all', label: 'Repeat all' },
                        { value: 'one', label: 'Repeat one' },
                      ]}
                    />
                    <ToggleRow
                      label="Default shuffle"
                      description="Start new sessions with shuffle already enabled."
                      checked={settings.playback.default_shuffle}
                      onChange={(checked) => void updateSettings({ playback: { default_shuffle: checked } })}
                    />
                  </div>
                </SettingsCard>

                <SettingsCard title="Now Playing Defaults" description="Choose how the cinematic playback surface should open.">
                  <div className="grid gap-5 md:grid-cols-2">
                    <SelectField
                      label="Default view"
                      value={settings.playback.now_playing_default_view}
                      onChange={(value) => void updateSettings({ playback: { now_playing_default_view: value as AppSettings['playback']['now_playing_default_view'] } })}
                      options={[
                        { value: 'visualizer', label: 'Bars' },
                        { value: 'waveform', label: 'Waveform' },
                        { value: 'lyrics', label: 'Lyrics' },
                      ]}
                    />
                    <ToggleRow
                      label="Open Collection Memory by default"
                      description="Show the floating memory drawer when entering Now Playing."
                      checked={settings.playback.now_playing_memory_open}
                      onChange={(checked) => void updateSettings({ playback: { now_playing_memory_open: checked } })}
                    />
                    <ToggleRow
                      label="Show bottom bar while paused"
                      description="Keep transport visible when playback is paused."
                      checked={settings.playback.show_now_playing_bar_when_paused}
                      onChange={(checked) => void updateSettings({ playback: { show_now_playing_bar_when_paused: checked } })}
                    />
                    <SelectField
                      label="History threshold"
                      value={settings.playback.history_threshold}
                      onChange={(value) => void updateSettings({ playback: { history_threshold: value as AppSettings['playback']['history_threshold'] } })}
                      options={[
                        { value: 'start', label: 'Track start' },
                        { value: '30s', label: 'After 30 seconds' },
                        { value: '50%', label: 'After 50%' },
                      ]}
                    />
                  </div>
                </SettingsCard>
              </>
            )}

            {activeTab === 'library' && (
              <>
                <SettingsCard title="Library Folders" description="Choose which parts of your collection Nuvibe should index.">
                  <div className="space-y-3">
                    <AnimatePresence mode="popLayout">
                      {selectedFolders.map((folder, index) => (
                        <motion.div
                          key={folder}
                          initial={{ opacity: 0, x: -20, height: 0 }}
                          animate={{ opacity: 1, x: 0, height: 'auto' }}
                          exit={{ opacity: 0, x: 20, height: 0 }}
                          transition={{ delay: index * 0.03, duration: 0.2 }}
                          className="flex items-center justify-between rounded-xl theme-panel px-4 py-3"
                        >
                          <span className="truncate font-mono text-sm theme-text-secondary">{folder}</span>
                          <button
                            onClick={() => void handleRemoveFolder(folder)}
                            className="ml-4 rounded-lg px-3 py-1.5 text-sm font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300"
                          >
                            Remove
                          </button>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                    <button
                      onClick={handleAddFolder}
                      className="w-full rounded-xl theme-panel px-4 py-3 text-sm font-medium theme-text-secondary transition-colors hover:text-[color:var(--text-primary)] flex items-center justify-center gap-2 theme-hover-surface"
                    >
                      <FolderOpen size={18} />
                      Add Music Folder
                    </button>
                  </div>
                </SettingsCard>

                <SettingsCard title="Scan Behavior" description="Control how aggressively the library stays in sync.">
                  <div className="grid gap-5 md:grid-cols-2">
                    <ToggleRow
                      label="Scan on startup"
                      description="Run a startup scan when the app opens."
                      checked={settings.library.scan_on_startup}
                      onChange={(checked) => void updateSettings({ library: { scan_on_startup: checked } })}
                    />
                    <ToggleRow
                      label="Remove missing tracks on scan"
                      description="Delete library entries when files are no longer found in scanned folders."
                      checked={settings.library.cleanup_missing_tracks}
                      onChange={(checked) => void updateSettings({ library: { cleanup_missing_tracks: checked } })}
                    />
                  </div>
                  <div className="mt-6">
                    <button
                      onClick={() => void handleScanLibrary()}
                      disabled={isScanning || selectedFolders.length === 0}
                      className="px-6 py-3 text-white rounded-xl active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-2 font-medium shadow-lg"
                      style={{
                        backgroundColor: themeColors.accent,
                        boxShadow: `0 10px 15px -3px ${themeColors.accentRgba(0.2)}`,
                      }}
                    >
                      <RefreshCw size={18} className={isScanning ? 'animate-spin' : ''} />
                      {isScanning ? 'Scanning...' : 'Scan Library'}
                    </button>
                  </div>
                </SettingsCard>

                <SettingsCard title="Library Defaults" description="Choose how the library opens before you start browsing.">
                  <div className="grid gap-5 md:grid-cols-3">
                    <SelectField
                      label="Default grouping"
                      value={settings.library.default_group_by}
                      onChange={(value) => void updateSettings({ library: { default_group_by: value as AppSettings['library']['default_group_by'] } })}
                      options={[
                        { value: 'album', label: 'Album' },
                        { value: 'artist', label: 'Artist' },
                        { value: 'none', label: 'Flat list' },
                      ]}
                    />
                    <SelectField
                      label="Default sorting"
                      value={settings.library.default_sort_by}
                      onChange={(value) => void updateSettings({ library: { default_sort_by: value as AppSettings['library']['default_sort_by'] } })}
                      options={[
                        { value: 'artist', label: 'Artist' },
                        { value: 'album', label: 'Album' },
                        { value: 'title', label: 'Title' },
                        { value: 'duration', label: 'Duration' },
                      ]}
                    />
                    <ToggleRow
                      label="Remember library view"
                      description="Persist your active group and sort choices as the default."
                      checked={settings.library.remember_library_view}
                      onChange={(checked) => void updateSettings({ library: { remember_library_view: checked } })}
                    />
                  </div>
                </SettingsCard>

                {(isScanning || scanProgress || lastScanSummary) && (
                  <SettingsCard title="Scan Status" description="Current indexing activity and the latest completed result.">
                    {isScanning && scanProgress ? (
                      <div className="space-y-4">
                        <div>
                          <div className="mb-2 flex items-center justify-between text-sm">
                            <span className="theme-text-secondary">Scanning now</span>
                            <span className="theme-text-tertiary">{scanProgress.processed_files} files</span>
                          </div>
                          <div className="h-2 rounded-full overflow-hidden theme-panel">
                            <motion.div
                              className="h-full animate-pulse"
                              style={{ backgroundColor: themeColors.accent }}
                              initial={{ opacity: 0.5 }}
                              animate={{ opacity: 1 }}
                            />
                          </div>
                        </div>
                        <p className="truncate text-sm theme-text-secondary">{scanProgress.current_path}</p>
                        <div className="grid grid-cols-2 gap-3 text-sm theme-text-secondary">
                          <div>Imported: <span className="theme-text-primary">{scanProgress.imported_tracks}</span></div>
                          <div>Skipped: <span className="theme-text-primary">{scanProgress.skipped_tracks}</span></div>
                          <div>Failed: <span className="theme-text-primary">{scanProgress.failed_files}</span></div>
                          <div>Processed: <span className="theme-text-primary">{scanProgress.processed_files}</span></div>
                        </div>
                      </div>
                    ) : lastScanSummary ? (
                      <div className="space-y-3">
                        <p className="text-sm theme-text-secondary">
                          Last scan: <span className="theme-text-primary">{new Date(lastScanSummary.completed_at).toLocaleString()}</span>
                        </p>
                        <div className="grid grid-cols-2 gap-3 text-sm theme-text-secondary">
                          <div>Processed: <span className="theme-text-primary">{lastScanSummary.processed_files}</span></div>
                          <div>Imported: <span className="theme-text-primary">{lastScanSummary.imported_tracks}</span></div>
                          <div>Skipped: <span className="theme-text-primary">{lastScanSummary.skipped_tracks}</span></div>
                          <div>Removed: <span className="theme-text-primary">{lastScanSummary.removed_tracks}</span></div>
                          <div>Failed: <span className="theme-text-primary">{lastScanSummary.failed_files}</span></div>
                          <div>Folders: <span className="theme-text-primary">{lastScanSummary.scanned_roots.length}</span></div>
                        </div>
                      </div>
                    ) : null}
                  </SettingsCard>
                )}
              </>
            )}

            {activeTab === 'collection' && (
              <SettingsCard title="Collection Memory" description="Decide how much of your listening behavior Nuvibe should remember.">
                <div className="grid gap-5 md:grid-cols-2">
                  <ToggleRow
                    label="Record listening history"
                    description="Drive Collection home, album insights, and memory panels from local play history."
                    checked={settings.collection.record_listening_history}
                    onChange={(checked) => void updateSettings({ collection: { record_listening_history: checked } })}
                  />
                  <InfoTile
                    label="Privacy"
                    value="Local only"
                    description="Nothing in this settings expansion sends your listening history to a cloud service."
                  />
                </div>
              </SettingsCard>
            )}

            {activeTab === 'window' && (
              <>
                <SettingsCard title="Startup Behavior" description="Control where the app opens and how the shell behaves.">
                  <div className="grid gap-5 md:grid-cols-2">
                    <SelectField
                      label="Launch into view"
                      value={settings.window.launch_view}
                      onChange={(value) => void updateSettings({ window: { launch_view: value as AppSettings['window']['launch_view'] } })}
                      options={[
                        { value: 'collection', label: 'Collection' },
                        { value: 'library', label: 'Library' },
                        { value: 'nowplaying', label: 'Now Playing' },
                        { value: 'albums', label: 'Albums' },
                        { value: 'playlists', label: 'Playlists' },
                        { value: 'settings', label: 'Settings' },
                      ]}
                    />
                    <ToggleRow
                      label="Restore last active view"
                      description="Return to the last view you were using instead of the launch default."
                      checked={settings.window.restore_last_view}
                      onChange={(checked) => void updateSettings({ window: { restore_last_view: checked } })}
                    />
                    <ToggleRow
                      label="Start maximized"
                      description="Open the main window maximized on app launch."
                      checked={settings.window.start_maximized}
                      onChange={(checked) => void updateSettings({ window: { start_maximized: checked } })}
                    />
                    <ToggleRow
                      label="Compact title bar"
                      description="Use a shorter title bar and tighter shell chrome."
                      checked={settings.window.compact_title_bar}
                      onChange={(checked) => void updateSettings({ window: { compact_title_bar: checked } })}
                    />
                  </div>
                </SettingsCard>
              </>
            )}

            {activeTab === 'advanced' && (
              <>
                <SettingsCard title="Advanced Behavior" description="Power-user controls that directly affect rendering and online lookups.">
                  <div className="grid gap-5 md:grid-cols-2">
                    <ToggleRow
                      label="Lyrics fetching"
                      description="Allow the lyrics panel to request online lyric data when available."
                      checked={settings.advanced.lyrics_enabled}
                      onChange={(checked) => void updateSettings({ advanced: { lyrics_enabled: checked } })}
                    />
                    <SelectField
                      label="Performance mode"
                      value={settings.advanced.performance_mode}
                      onChange={(value) => void updateSettings({ advanced: { performance_mode: value as AppSettings['advanced']['performance_mode'] } })}
                      options={[
                        { value: 'auto', label: 'Auto' },
                        { value: 'quality', label: 'Quality' },
                        { value: 'efficiency', label: 'Efficiency' },
                      ]}
                    />
                  </div>
                </SettingsCard>

                <SettingsCard title="Cleanup & Reset" description="Maintenance actions for the local app state.">
                  <div className="grid gap-4 md:grid-cols-3">
                    <ActionTile
                      title="Clear artwork cache"
                      description="Remove cached album artwork and let the app repopulate it on demand."
                      onClick={() => void handleClearArtworkCache()}
                      icon={<Trash2 size={18} />}
                    />
                    <ActionTile
                      title="Clear listening history"
                      description="Reset Collection memory, activity, and play-based recommendations."
                      onClick={() => void handleClearHistory()}
                      icon={<Trash2 size={18} />}
                    />
                    <ActionTile
                      title="Reset all settings"
                      description="Restore every setting to the current app defaults."
                      onClick={() => void handleResetAll()}
                      icon={<RefreshCw size={18} />}
                    />
                  </div>
                </SettingsCard>
              </>
            )}
          </div>
        </div>
      </div>

      <Modal isOpen={modalState.isOpen} onClose={closeModal} title={modalState.title}>
        <div className="flex flex-col items-center text-center">
          {modalState.type === 'success' && <CheckCircle size={48} className="text-green-500 mb-4" />}
          {modalState.type === 'error' && <XCircle size={48} className="text-red-500 mb-4" />}
          {modalState.type === 'info' && <AlertCircle size={48} className="mb-4" style={{ color: themeColors.accent }} />}
          <p className="theme-text-secondary mb-6">{modalState.message}</p>
          <button
            onClick={closeModal}
            className="px-6 py-2.5 text-white rounded-lg active:scale-95 transition-all duration-200 font-medium"
            style={{ backgroundColor: themeColors.accent }}
          >
            OK
          </button>
        </div>
      </Modal>
    </div>
  );
}

function SettingsCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl theme-panel p-6">
      <div className="mb-5">
        <h3 className="text-lg font-semibold theme-text-primary">{title}</h3>
        <p className="mt-1 text-sm theme-text-tertiary">{description}</p>
      </div>
      {children}
    </section>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="rounded-2xl theme-panel px-4 py-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="font-medium theme-text-primary">{label}</div>
          <p className="mt-1 text-sm leading-relaxed theme-text-tertiary">{description}</p>
        </div>
        <button
          onClick={() => onChange(!checked)}
          className="relative h-7 w-12 rounded-full transition-colors"
          style={{ backgroundColor: checked ? 'var(--accent-color)' : 'var(--panel-muted-strong)' }}
        >
          <span className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
      </div>
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium theme-text-secondary">{label}</span>
      <CustomSelect
        value={value}
        onChange={onChange}
        options={options}
      />
    </label>
  );
}

function RangeField({
  label,
  value,
  min,
  max,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block rounded-2xl theme-panel px-4 py-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-medium theme-text-secondary">{label}</span>
        <span className="text-sm theme-text-primary">{value}{suffix}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(parseInt(event.target.value, 10))}
        className="w-full"
      />
    </label>
  );
}

function ActionButton({
  children,
  active,
  onClick,
}: {
  children: ReactNode;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 font-medium transition-all ${
        active
          ? 'theme-text-primary'
          : 'theme-text-secondary hover:text-[color:var(--text-primary)]'
      }`}
      style={{
        border: '1px solid var(--panel-border)',
        backgroundColor: active ? 'var(--panel-elevated)' : 'var(--panel-muted)',
      }}
    >
      {children}
    </button>
  );
}

function ActionTile({
  title,
  description,
  onClick,
  icon,
}: {
  title: string;
  description: string;
  onClick: () => void;
  icon: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="rounded-2xl theme-panel p-4 text-left transition-colors theme-hover-surface"
    >
      <div className="mb-3 flex items-center gap-2 theme-text-primary">
        {icon}
        <span className="font-medium">{title}</span>
      </div>
      <p className="text-sm leading-relaxed theme-text-tertiary">{description}</p>
    </button>
  );
}

function InfoTile({
  label,
  value,
  description,
}: {
  label: string;
  value: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl theme-panel px-4 py-4">
      <div className="text-xs uppercase tracking-[0.18em] theme-text-tertiary">{label}</div>
      <div className="mt-2 text-lg font-semibold theme-text-primary">{value}</div>
      <p className="mt-2 text-sm theme-text-tertiary">{description}</p>
    </div>
  );
}
