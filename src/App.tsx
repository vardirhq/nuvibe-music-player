import { useState, useEffect } from 'react'
import { motion, AnimatePresence, MotionConfig } from 'framer-motion'
import LibraryView from './components/LibraryView'
import CollectionView from './components/CollectionView'
import NowPlayingView from './components/NowPlayingView'
import QueueView from './components/QueueView'
import AlbumsView from './components/AlbumsView'
import PlaylistsView from './components/PlaylistsView'
import SettingsView from './components/SettingsView'
import TitleBar from './components/TitleBar'
import NowPlayingBar from './components/NowPlayingBar'
import DynamicBackground from './components/DynamicBackground'
import ThemeProvider from './components/ThemeProvider'
import { Home, Music, Disc, List, Settings, Disc3 } from 'lucide-react'
import { usePlayerStore } from './store/playerStore'
import { useLibraryStore } from './store/libraryStore'
import { useAudioPlayer } from './hooks/useAudioPlayer'
import { electronAPI } from './api/electronAPI'
import { audioPlayer } from './services/audioPlayer'
import { useAppSettingsStore } from './store/appSettingsStore'
import { getLibraryFolders, getTracks, scanLibrary } from './api/tauriCommands'
import { useThemeStore } from './store/themeStore'

type View = 'collection' | 'library' | 'nowplaying' | 'queue' | 'albums' | 'playlists' | 'settings'

function App() {
  const [currentView, setCurrentView] = useState<View>('collection')
  const [didApplyLaunchView, setDidApplyLaunchView] = useState(false)
  const { currentTrack, playbackState, volume, setCurrentTrack, setPlaybackState, setPlaybackSource, setRepeat, setShuffle, setVolume } = usePlayerStore()
  const setTracks = useLibraryStore((state) => state.setTracks)
  const setIsScanning = useLibraryStore((state) => state.setIsScanning)
  const { settings, isLoaded, loadSettings, patchSettings } = useAppSettingsStore()
  const hydrateTheme = useThemeStore((state) => state.hydrateTheme)
  const shellDensity = settings?.appearance.shell_density ?? 'default'
  const shellGapClass = shellDensity === 'compact' ? 'm-3' : shellDensity === 'spacious' ? 'm-5' : 'm-4'
  const sidebarWidthClass = shellDensity === 'compact' ? 'w-64' : shellDensity === 'spacious' ? 'w-80' : 'w-72'
  const sidebarHeaderClass = shellDensity === 'compact' ? 'p-6' : shellDensity === 'spacious' ? 'p-9' : 'p-8'
  const sidebarNavClass = shellDensity === 'compact' ? 'p-4 space-y-1.5' : shellDensity === 'spacious' ? 'p-6 space-y-3' : 'p-5 space-y-2'
  const navButtonClass = shellDensity === 'compact' ? 'gap-3 px-3 py-3 rounded-xl text-[13px]' : shellDensity === 'spacious' ? 'gap-4 px-5 py-4 rounded-[20px] text-[15px]' : 'gap-4 px-4 py-3.5 rounded-2xl text-sm'
  const navIconBoxClass = shellDensity === 'compact' ? 'h-9 w-9 rounded-lg' : shellDensity === 'spacious' ? 'h-11 w-11 rounded-2xl' : 'h-10 w-10 rounded-xl'
  const mainPanelClass = shellDensity === 'compact' ? 'rounded-[26px]' : shellDensity === 'spacious' ? 'rounded-[34px]' : 'rounded-[30px]'
  
  // Initialize audio player once at app level
  useAudioPlayer()

  useEffect(() => {
    void loadSettings()
  }, [loadSettings])

  useEffect(() => {
    if (!settings) {
      return
    }

    hydrateTheme({
      mode: settings.appearance.mode,
      accentColor: settings.appearance.accent_color,
      customAccentColor: settings.appearance.custom_accent_color,
    })

    setRepeat(settings.playback.default_repeat)
    setShuffle(settings.playback.default_shuffle)

    const initialVolume = settings.playback.remember_last_volume
      ? settings.playback.last_volume
      : settings.playback.startup_volume

    setVolume(initialVolume)
    audioPlayer.setVolume(initialVolume / 100)
  }, [settings, hydrateTheme, setRepeat, setShuffle, setVolume])

  useEffect(() => {
    if (!settings || didApplyLaunchView) {
      return
    }

    const nextView = settings.window.restore_last_view
      ? settings.window.last_view
      : settings.window.launch_view

    setCurrentView(nextView)
    setDidApplyLaunchView(true)
  }, [settings, didApplyLaunchView])

  useEffect(() => {
    if (!settings?.window.restore_last_view || !isLoaded) {
      return
    }

    void patchSettings({
      window: {
        last_view: currentView,
      },
    })
  }, [currentView, settings?.window.restore_last_view, isLoaded, patchSettings])

  useEffect(() => {
    if (!settings?.playback.remember_last_volume || !isLoaded) {
      return
    }

    void patchSettings({
      playback: {
        last_volume: volume,
      },
    })
  }, [volume, settings?.playback.remember_last_volume, isLoaded, patchSettings])

  useEffect(() => {
    if (!settings?.library.scan_on_startup || !isLoaded) {
      return
    }

    let cancelled = false

    const runStartupScan = async () => {
      try {
        const folders = await getLibraryFolders()
        if (folders.length === 0 || cancelled) {
          return
        }

        setIsScanning(true)
        await scanLibrary(folders)
        if (!cancelled) {
          const tracks = await getTracks()
          setTracks(tracks)
        }
      } catch (error) {
        console.error('Startup scan failed:', error)
      } finally {
        if (!cancelled) {
          setIsScanning(false)
        }
      }
    }

    void runStartupScan()

    return () => {
      cancelled = true
    }
  }, [settings?.library.scan_on_startup, isLoaded, setIsScanning, setTracks])

  // Handle audio files opened from file system
  useEffect(() => {
    if (window.electronAPI && window.electronAPI.onOpenAudioFile) {
      window.electronAPI.onOpenAudioFile(async (filePath: string) => {
        try {
          console.log('[App] Opening audio file:', filePath);
          
          // Open the file via IPC
          const result = await electronAPI.openAudioFile(filePath);
          
          if (result.success && result.track) {
            // Set as current track
            setCurrentTrack(result.track);
            setPlaybackSource('library', [result.track], 0);
            
            // Play the track
            await audioPlayer.playTrack(result.track, result.filePath);
            setPlaybackState('playing');
            
            // Switch to Now Playing view
            setCurrentView('nowplaying');
          }
        } catch (error) {
          console.error('[App] Failed to open audio file:', error);
        }
      });
    }
  }, [setCurrentTrack, setPlaybackState, setPlaybackSource, setCurrentView])

  return (
    <MotionConfig reducedMotion={settings?.appearance.reduce_motion === 'on' ? 'always' : settings?.appearance.reduce_motion === 'off' ? 'never' : 'user'}>
    <ThemeProvider>
      <div className="flex flex-col h-full w-full relative theme-text-primary">
        <DynamicBackground />
        <div className="relative z-10 flex flex-col h-full w-full backdrop-blur-md" style={{ backgroundColor: 'var(--app-shell-overlay)' }}>
          <TitleBar compact={settings?.window.compact_title_bar ?? false} />
      
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <aside className={`${sidebarWidthClass} shell-panel sidebar-wash ${shellGapClass} mr-0 rounded-[28px] overflow-hidden flex flex-col`}>
          <div className={`${sidebarHeaderClass} relative`} style={{ borderBottom: '1px solid var(--panel-border)' }}>
            <div className="absolute inset-x-0 top-0 h-24 pointer-events-none" style={{ background: 'linear-gradient(135deg, var(--panel-muted-strong), transparent 70%)' }} />
            <div className="flex items-center gap-4 relative z-10">
              <img 
                src="/logo.png" 
                alt="Nuvibe Music Player Logo" 
                className="w-12 h-12 rounded-2xl shadow-lg"
                onError={(e) => {
                  // Hide logo if it fails to load
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
              <div className="flex flex-col">
                <span className="text-[11px] font-medium theme-text-tertiary tracking-[0.24em] uppercase">Collector Session</span>
                <h1 className="text-3xl tracking-tight leading-none mt-1 display-face theme-text-primary">Nuvibe</h1>
                <span className="text-xs font-medium theme-text-secondary tracking-wide mt-1">Desktop listening room</span>
              </div>
            </div>
          </div>
          
          <nav className={`flex-1 ${sidebarNavClass}`}>
            {[
              { id: 'collection', icon: Home, label: 'Collection' },
              { id: 'library', icon: Music, label: 'Library' },
              { id: 'nowplaying', icon: Disc, label: 'Now Playing' },
              { id: 'queue', icon: List, label: 'Queue' },
              { id: 'albums', icon: Disc3, label: 'Albums' },
              { id: 'playlists', icon: List, label: 'Playlists' },
              { id: 'settings', icon: Settings, label: 'Settings' },
            ].map((item, index) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <motion.button
                  key={item.id}
                  onClick={() => setCurrentView(item.id as View)}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05, duration: 0.3 }}
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.98 }}
                  className={`w-full flex items-center ${navButtonClass} font-medium transition-all duration-200 relative overflow-hidden ${
                    isActive
                      ? 'theme-text-primary shadow-sm'
                      : 'theme-text-secondary hover:text-[color:var(--text-primary)]'
                  }`}
                  style={!isActive ? { backgroundColor: 'transparent' } : undefined}
                >
                  {isActive && (
                    <motion.div
                      layoutId="activeNav"
                      className="absolute inset-0 rounded-2xl"
                      style={{
                        background: `linear-gradient(90deg, rgba(var(--accent-r), var(--accent-g), var(--accent-b), 0.22), var(--panel-muted))`,
                        border: '1px solid var(--panel-border)'
                      }}
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                  <div
                    className={`relative z-10 flex ${navIconBoxClass} items-center justify-center border`}
                    style={isActive ? {
                      backgroundColor: 'rgba(255,255,255,0.08)',
                      borderColor: 'rgba(255,255,255,0.12)',
                    } : {
                      backgroundColor: 'rgba(255,255,255,0.02)',
                      borderColor: 'rgba(255,255,255,0.06)',
                    }}
                  >
                    <Icon size={18} strokeWidth={isActive ? 2.5 : 2} className="relative z-10" />
                  </div>
                  <span className="relative z-10">{item.label}</span>
                </motion.button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className={`flex-1 overflow-auto ${shellGapClass} ml-4 ${mainPanelClass} shell-panel`} style={{ backgroundColor: 'var(--app-panel-overlay)' }}>
          <AnimatePresence mode="wait">
            {currentView === 'library' && (
              <motion.div
                key="library"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <LibraryView />
              </motion.div>
            )}
            {currentView === 'collection' && (
              <motion.div
                key="collection"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <CollectionView onOpenNowPlaying={() => setCurrentView('nowplaying')} />
              </motion.div>
            )}
            {currentView === 'nowplaying' && (
              <motion.div
                key="nowplaying"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
                className="h-full"
              >
                <NowPlayingView />
              </motion.div>
            )}
            {currentView === 'queue' && (
              <motion.div
                key="queue"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <QueueView />
              </motion.div>
            )}
            {currentView === 'albums' && (
              <motion.div
                key="albums"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <AlbumsView />
              </motion.div>
            )}
            {currentView === 'playlists' && (
              <motion.div
                key="playlists"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <PlaylistsView />
              </motion.div>
            )}
            {currentView === 'settings' && (
              <motion.div
                key="settings"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                <SettingsView />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Now Playing Bar - Always visible when track is playing */}
      <AnimatePresence>
        {currentTrack && (playbackState === 'playing' || (settings?.playback.show_now_playing_bar_when_paused ?? true) && playbackState === 'paused') && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
          >
            <NowPlayingBar />
          </motion.div>
        )}
      </AnimatePresence>
      </div>
      </div>
    </ThemeProvider>
    </MotionConfig>
  )
}

export default App
