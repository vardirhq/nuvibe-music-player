import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import LibraryView from './components/LibraryView'
import NowPlayingView from './components/NowPlayingView'
import QueueView from './components/QueueView'
import AlbumsView from './components/AlbumsView'
import PlaylistsView from './components/PlaylistsView'
import SettingsView from './components/SettingsView'
import TitleBar from './components/TitleBar'
import NowPlayingBar from './components/NowPlayingBar'
import DynamicBackground from './components/DynamicBackground'
import ThemeProvider from './components/ThemeProvider'
import { Music, Disc, List, Settings, Disc3 } from 'lucide-react'
import { usePlayerStore } from './store/playerStore'
import { useAudioPlayer } from './hooks/useAudioPlayer'
import { electronAPI } from './api/electronAPI'
import { audioPlayer } from './services/audioPlayer'
import { getTrackFilePath } from './api/tauriCommands'

type View = 'library' | 'nowplaying' | 'queue' | 'albums' | 'playlists' | 'settings'

function App() {
  const [currentView, setCurrentView] = useState<View>('library')
  const { currentTrack, setCurrentTrack, setPlaybackState, setPlaybackSource } = usePlayerStore()
  
  // Initialize audio player once at app level
  useAudioPlayer()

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
    <ThemeProvider>
      <div className="flex flex-col h-full w-full text-white relative">
        <DynamicBackground />
        <div className="relative z-10 flex flex-col h-full w-full bg-[#0a0a0f]/80 backdrop-blur-sm">
          <TitleBar />
      
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <aside className="w-64 bg-[#0f0f15] border-r border-white/[0.06] flex flex-col">
          <div className="p-8 border-b border-white/[0.06]">
            <div className="flex items-center gap-3">
              <img 
                src="/logo.png" 
                alt="Nuvibe Music Player Logo" 
                className="w-10 h-10 rounded-lg"
                onError={(e) => {
                  // Hide logo if it fails to load
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
              <div className="flex flex-col">
                <h1 className="text-2xl font-bold tracking-tight text-white">Nuvibe</h1>
                <span className="text-xs font-medium text-gray-500 tracking-wide uppercase">Music Player</span>
              </div>
            </div>
          </div>
          
          <nav className="flex-1 p-3 space-y-0.5">
            {[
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
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 relative ${
                    isActive
                      ? 'bg-[#6366f1]/20 text-white shadow-sm'
                      : 'text-gray-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="activeNav"
                      className="absolute inset-0 bg-[#6366f1]/20 rounded-lg"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                  <Icon size={19} strokeWidth={isActive ? 2.5 : 2} className="relative z-10" />
                  <span className="relative z-10">{item.label}</span>
                </motion.button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-auto bg-[#0a0a0f]">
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
            {currentView === 'nowplaying' && (
              <motion.div
                key="nowplaying"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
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
        {currentTrack && (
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
  )
}

export default App
