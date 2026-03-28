import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePlayerStore } from '../store/playerStore';
import { getTrackFilePath, getArtwork } from '../api/tauriCommands';
import { audioPlayer } from '../services/audioPlayer';
import { Play, Pause, SkipBack, SkipForward, Volume2, Shuffle, Repeat, Repeat1 } from 'lucide-react';
import { useThemeColors } from '../hooks/useThemeColors';

export default function NowPlayingBar() {
  const currentTrack = usePlayerStore((state) => state.currentTrack);
  const playbackState = usePlayerStore((state) => state.playbackState);
  const shuffle = usePlayerStore((state) => state.shuffle);
  const repeat = usePlayerStore((state) => state.repeat);
  const playbackSource = usePlayerStore((state) => state.playbackSource);
  const toggleShuffle = usePlayerStore((state) => state.toggleShuffle);
  const setRepeat = usePlayerStore((state) => state.setRepeat);
  const nextTrack = usePlayerStore((state) => state.nextTrack);
  const previousTrack = usePlayerStore((state) => state.previousTrack);

  const [artwork, setArtwork] = useState<string | null>(null);
  const themeColors = useThemeColors();

  useEffect(() => {
    if (currentTrack?.artwork_hash) {
      loadArtwork(currentTrack.artwork_hash);
    } else {
      setArtwork(null);
    }
  }, [currentTrack]);

  async function loadArtwork(hash: string) {
    try {
      const data = await getArtwork(hash);
      setArtwork(data);
    } catch (error) {
      console.error('Failed to load artwork:', error);
    }
  }

  const handlePlayPause = async () => {
    if (!currentTrack) return;
    
    try {
      if (playbackState === 'playing') {
        audioPlayer.pause();
      } else if (playbackState === 'paused') {
        audioPlayer.resume();
      } else {
        // Stopped - start playing
        const filePath = await getTrackFilePath(currentTrack.id);
        if (!filePath) {
          throw new Error('File path not found for track');
        }
        await audioPlayer.playTrack(currentTrack, filePath);
      }
    } catch (error) {
      console.error('Failed to toggle playback:', error);
    }
  };

  const handleNext = async () => {
    await nextTrack();
  };

  const handlePrevious = async () => {
    await previousTrack();
  };

  const cycleRepeat = () => {
    if (repeat === 'off') setRepeat('all');
    else if (repeat === 'all') setRepeat('one');
    else setRepeat('off');
  };

  if (!currentTrack) {
    return (
      <div className="h-24 glass border-t border-border flex items-center justify-center text-text-secondary">
        <div className="text-center">
          <Volume2 size={32} className="mx-auto mb-2 opacity-50" />
          <p className="text-sm">No track selected</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-20 flex items-center px-6 gap-4 backdrop-blur-sm border-t theme-divider" style={{ backgroundColor: 'var(--app-panel-overlay)' }}>
      {/* Artwork */}
      <AnimatePresence mode="wait">
        {artwork ? (
          <motion.img
            key={artwork}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ duration: 0.3 }}
            src={`data:image/jpeg;base64,${artwork}`}
            alt={currentTrack.album}
            className="w-14 h-14 rounded-lg object-cover shadow-lg"
          />
        ) : (
          <motion.div
            key="no-artwork"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="w-14 h-14 rounded-lg theme-panel flex items-center justify-center"
          >
            <Volume2 size={20} className="theme-text-tertiary" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Track Info */}
      <div className="flex-1 min-w-0">
        <motion.div
          key={currentTrack.title}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="font-medium truncate text-sm mb-0.5"
        >
          {currentTrack.title}
        </motion.div>
        <motion.div
          key={currentTrack.artist}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.3 }}
          className="text-xs theme-text-secondary truncate"
        >
          {currentTrack.artist} • {formatPlaybackSource(playbackSource)}
        </motion.div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-1">
        <motion.button
          onClick={toggleShuffle}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          className={`p-2 rounded-lg transition-all duration-200 ${
            shuffle ? '' : 'theme-text-secondary hover:text-[color:var(--text-primary)] theme-hover-surface'
          }`}
          style={shuffle ? { color: themeColors.accent, backgroundColor: themeColors.accentRgba(0.12) } : {}}
        >
          <Shuffle size={18} strokeWidth={shuffle ? 2.5 : 2} />
        </motion.button>
        <motion.button
          onClick={handlePrevious}
          whileHover={{ scale: 1.1, x: -2 }}
          whileTap={{ scale: 0.95 }}
          className="p-2 rounded-lg theme-text-secondary hover:text-[color:var(--text-primary)] theme-hover-surface transition-colors duration-200"
        >
          <SkipBack size={20} />
        </motion.button>
        <motion.button
          onClick={handlePlayPause}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="p-2.5 rounded-lg text-white transition-colors duration-200 shadow-md"
          style={{
            backgroundColor: themeColors.accent,
            boxShadow: `0 8px 20px ${themeColors.accentRgba(0.24)}`,
          }}
        >
          <AnimatePresence mode="wait">
            {playbackState === 'playing' ? (
              <motion.div
                key="pause"
                initial={{ scale: 0, rotate: -90 }}
                animate={{ scale: 1, rotate: 0 }}
                exit={{ scale: 0, rotate: 90 }}
                transition={{ duration: 0.2 }}
              >
                <Pause size={18} fill="currentColor" />
              </motion.div>
            ) : (
              <motion.div
                key="play"
                initial={{ scale: 0, rotate: -90 }}
                animate={{ scale: 1, rotate: 0 }}
                exit={{ scale: 0, rotate: 90 }}
                transition={{ duration: 0.2 }}
              >
                <Play size={18} fill="currentColor" />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.button>
        <motion.button
          onClick={handleNext}
          whileHover={{ scale: 1.1, x: 2 }}
          whileTap={{ scale: 0.95 }}
          className="p-2 rounded-lg theme-text-secondary hover:text-[color:var(--text-primary)] theme-hover-surface transition-colors duration-200"
        >
          <SkipForward size={20} />
        </motion.button>
        <motion.button
          onClick={cycleRepeat}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          className={`p-2 rounded-lg transition-colors duration-200 ${
            repeat !== 'off' ? '' : 'theme-text-secondary hover:text-[color:var(--text-primary)] theme-hover-surface'
          }`}
          style={repeat !== 'off' ? { color: themeColors.accent, backgroundColor: themeColors.accentRgba(0.12) } : {}}
        >
          {repeat === 'one' ? <Repeat1 size={18} strokeWidth={2.5} /> : <Repeat size={18} strokeWidth={repeat !== 'off' ? 2.5 : 2} />}
        </motion.button>
      </div>

      {/* Progress */}
      <PlaybackProgress accent={themeColors.accent} />

      {/* Volume */}
      <VolumeSlider accent={themeColors.accent} />
    </div>
  );
}

function PlaybackProgress({ accent }: { accent: string }) {
  const currentTime = usePlayerStore((state) => state.currentTime);
  const duration = usePlayerStore((state) => state.duration);
  const setCurrentTime = usePlayerStore((state) => state.setCurrentTime);
  const [isDragging, setIsDragging] = useState(false);

  const handleSeek = (newTime: number) => {
    try {
      audioPlayer.seek(newTime);
    } catch (error) {
      console.error('Failed to seek:', error);
    }
  };

  const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCurrentTime(parseInt(e.target.value, 10));
    setIsDragging(true);
  };

  const commitSeek = () => {
    if (!isDragging) {
      return;
    }
    handleSeek(currentTime);
    setIsDragging(false);
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex-1 flex items-center gap-3 max-w-md">
      <span className="text-xs theme-text-tertiary w-14 text-right font-mono">
        {formatTime(currentTime)}
      </span>
      <div className="flex-1 relative">
        <input
          type="range"
          min="0"
          max={duration || 100}
          value={Math.min(currentTime, duration || currentTime)}
          onChange={handleProgressChange}
          onMouseUp={commitSeek}
          onTouchEnd={commitSeek}
          className="w-full h-1 rounded-full appearance-none cursor-pointer"
          style={{
            background: `linear-gradient(to right, ${accent} 0%, ${accent} ${progress}%, rgba(255,255,255,0.08) ${progress}%, rgba(255,255,255,0.08) 100%)`
          }}
        />
      </div>
      <span className="text-xs theme-text-tertiary w-14 font-mono">
        {formatTime(duration)}
      </span>
    </div>
  );
}

function VolumeSlider({ accent }: { accent: string }) {
  const volume = usePlayerStore((state) => state.volume);
  const setVolume = usePlayerStore((state) => state.setVolume);

  return (
    <div className="flex items-center gap-2.5 w-36">
      <Volume2 size={18} className="theme-text-secondary" />
      <input
        type="range"
        min="0"
        max="100"
        value={volume}
        onChange={(e) => {
          const newVolume = parseInt(e.target.value, 10);
          setVolume(newVolume);
          audioPlayer.setVolume(newVolume / 100);
        }}
        className="flex-1 h-1 rounded-full appearance-none cursor-pointer"
        style={{
          background: `linear-gradient(to right, ${accent} 0%, ${accent} ${volume}%, rgba(255,255,255,0.08) ${volume}%, rgba(255,255,255,0.08) 100%)`
        }}
      />
    </div>
  );
}

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function formatPlaybackSource(source: string | null): string {
  if (!source) {
    return 'Standalone';
  }

  return source.charAt(0).toUpperCase() + source.slice(1);
}
