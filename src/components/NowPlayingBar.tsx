import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePlayerStore } from '../store/playerStore';
import { getTrackFilePath, getArtwork } from '../api/tauriCommands';
import { audioPlayer } from '../services/audioPlayer';
import { Play, Pause, SkipBack, SkipForward, Volume2, Shuffle, Repeat, Repeat1 } from 'lucide-react';

export default function NowPlayingBar() {
  const {
    currentTrack,
    playbackState,
    currentTime,
    volume,
    shuffle,
    repeat,
    toggleShuffle,
    setRepeat,
    nextTrack,
    previousTrack,
    setCurrentTime,
    setVolume,
  } = usePlayerStore();

  const [artwork, setArtwork] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Sync duration from audio player
  useEffect(() => {
    const updateDuration = () => {
      const dur = audioPlayer.getDuration();
      if (dur > 0) {
        setDuration(dur);
      } else if (currentTrack) {
        setDuration(currentTrack.duration_ms || 0);
      }
    };

    // Update immediately
    updateDuration();

    // Update periodically to catch duration when it loads
    const interval = setInterval(updateDuration, 500);
    return () => clearInterval(interval);
  }, [currentTrack]);

  useEffect(() => {
    if (currentTrack?.artwork_hash) {
      loadArtwork(currentTrack.artwork_hash);
    } else {
      setArtwork(null);
    }
  }, [currentTrack]);

  useEffect(() => {
    const dur = audioPlayer.getDuration();
    if (dur > 0) {
      setDuration(dur);
    } else if (currentTrack) {
      setDuration(currentTrack.duration_ms || 0);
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

  const handleSeek = (newTime: number) => {
    try {
      audioPlayer.seek(newTime);
      // Don't set currentTime here - let the audio player update it naturally
    } catch (error) {
      console.error('Failed to seek:', error);
    }
  };

  const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseInt(e.target.value);
    setCurrentTime(newTime);
    setIsDragging(true);
  };

  const handleProgressMouseUp = () => {
    if (isDragging && currentTime !== undefined) {
      handleSeek(currentTime);
      setIsDragging(false);
    }
  };

  const handleNext = async () => {
    const hasNext = await nextTrack();
    if (hasNext) {
      const updatedTrack = usePlayerStore.getState().currentTrack;
      if (updatedTrack) {
        try {
          const filePath = await getTrackFilePath(updatedTrack.id);
          if (!filePath) {
            throw new Error('File path not found for track');
          }
          await audioPlayer.playTrack(updatedTrack, filePath);
        } catch (error) {
          console.error('Failed to play next track:', error);
        }
      }
    }
  };

  const handlePrevious = async () => {
    const hasPrev = await previousTrack();
    if (hasPrev) {
      const updatedTrack = usePlayerStore.getState().currentTrack;
      if (updatedTrack) {
        try {
          const filePath = await getTrackFilePath(updatedTrack.id);
          if (!filePath) {
            throw new Error('File path not found for track');
          }
          await audioPlayer.playTrack(updatedTrack, filePath);
        } catch (error) {
          console.error('Failed to play previous track:', error);
        }
      }
    }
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
    <div className="h-20 bg-[#0f0f15] border-t border-white/[0.06] flex items-center px-6 gap-4 backdrop-blur-sm">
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
            className="w-14 h-14 rounded-lg bg-white/[0.03] border border-white/[0.06] flex items-center justify-center"
          >
            <Volume2 size={20} className="text-gray-500" />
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
          className="text-xs text-gray-400 truncate"
        >
          {currentTrack.artist}
        </motion.div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-1">
        <motion.button
          onClick={toggleShuffle}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          className={`p-2 rounded-lg transition-all duration-200 ${
            shuffle ? 'text-[#6366f1] bg-[#6366f1]/10' : 'text-gray-400 hover:text-white hover:bg-white/[0.04]'
          }`}
        >
          <Shuffle size={18} strokeWidth={shuffle ? 2.5 : 2} />
        </motion.button>
        <motion.button
          onClick={handlePrevious}
          whileHover={{ scale: 1.1, x: -2 }}
          whileTap={{ scale: 0.95 }}
          className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/[0.04] transition-colors duration-200"
        >
          <SkipBack size={20} />
        </motion.button>
        <motion.button
          onClick={handlePlayPause}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="p-2.5 rounded-lg bg-[#6366f1] text-white hover:bg-[#5856eb] transition-colors duration-200 shadow-md shadow-[#6366f1]/20"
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
          className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/[0.04] transition-colors duration-200"
        >
          <SkipForward size={20} />
        </motion.button>
        <motion.button
          onClick={cycleRepeat}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          className={`p-2 rounded-lg transition-colors duration-200 ${
            repeat !== 'off' ? 'text-[#6366f1] bg-[#6366f1]/10' : 'text-gray-400 hover:text-white hover:bg-white/[0.04]'
          }`}
        >
          {repeat === 'one' ? <Repeat1 size={18} strokeWidth={2.5} /> : <Repeat size={18} strokeWidth={repeat !== 'off' ? 2.5 : 2} />}
        </motion.button>
      </div>

      {/* Progress */}
      <div className="flex-1 flex items-center gap-3 max-w-md">
        <span className="text-xs text-gray-500 w-14 text-right font-mono">
          {formatTime(currentTime)}
        </span>
        <div className="flex-1 relative">
          <input
            type="range"
            min="0"
            max={duration || 100}
            value={currentTime}
            onChange={handleProgressChange}
            onMouseUp={handleProgressMouseUp}
            className="w-full h-1 bg-white/[0.08] rounded-full appearance-none cursor-pointer"
            style={{
              background: `linear-gradient(to right, #6366f1 0%, #6366f1 ${(currentTime / (duration || 1)) * 100}%, rgba(255,255,255,0.08) ${(currentTime / (duration || 1)) * 100}%, rgba(255,255,255,0.08) 100%)`
            }}
          />
        </div>
        <span className="text-xs text-gray-500 w-14 font-mono">
          {formatTime(duration)}
        </span>
      </div>

      {/* Volume */}
      <div className="flex items-center gap-2.5 w-36">
        <Volume2 size={18} className="text-gray-400" />
        <input
          type="range"
          min="0"
          max="100"
          value={volume}
          onChange={(e) => {
            const newVolume = parseInt(e.target.value);
            setVolume(newVolume);
            audioPlayer.setVolume(newVolume / 100);
          }}
          className="flex-1 h-1 bg-white/[0.08] rounded-full appearance-none cursor-pointer"
          style={{
            background: `linear-gradient(to right, #6366f1 0%, #6366f1 ${volume}%, rgba(255,255,255,0.08) ${volume}%, rgba(255,255,255,0.08) 100%)`
          }}
        />
      </div>
    </div>
  );
}

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

