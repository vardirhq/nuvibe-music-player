import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePlayerStore } from '../store/playerStore';
import { getTrackFilePath, getArtwork } from '../api/tauriCommands';
import { audioPlayer } from '../services/audioPlayer';
import { Play, Pause, SkipBack, SkipForward, Volume2, Shuffle, Repeat, Repeat1, Music, Disc3 } from 'lucide-react';
import AudioVisualizer from './AudioVisualizer';
import WaveformVisualizer from './WaveformVisualizer';
import LyricsView from './LyricsView';
import { useThemeColors } from '../hooks/useThemeColors';

export default function NowPlayingView() {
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
  
  const themeColors = useThemeColors();

  const [artwork, setArtwork] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [viewMode, setViewMode] = useState<'visualizer' | 'waveform' | 'lyrics'>('visualizer');

  useEffect(() => {
    if (currentTrack?.artwork_hash) {
      loadArtwork(currentTrack.artwork_hash);
    } else {
      setArtwork(null);
    }
  }, [currentTrack]);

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

    updateDuration();
    const interval = setInterval(updateDuration, 500);
    return () => clearInterval(interval);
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
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="h-full flex items-center justify-center"
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            className="w-32 h-32 mx-auto mb-6 rounded-full bg-white/5 flex items-center justify-center"
          >
            <Volume2 size={48} className="text-gray-500" />
          </motion.div>
          <motion.h2
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-2xl font-semibold mb-2 text-gray-300"
          >
            Nothing Playing
          </motion.h2>
          <motion.p
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="text-gray-500"
          >
            Select a track to start playing
          </motion.p>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="h-full flex flex-col relative overflow-hidden"
    >
      {/* Background Visualizer Area */}
      <div className="absolute inset-0 overflow-hidden">
        <AnimatePresence mode="wait">
          {viewMode === 'visualizer' && (
            <motion.div
              key="visualizer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="absolute inset-0"
            >
              <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0f] via-[#0a0a0f]/80 to-[#0a0a0f] z-10" />
              <div className="h-full">
                <AudioVisualizer mode="bars" height={600} />
              </div>
            </motion.div>
          )}
          {viewMode === 'waveform' && (
            <motion.div
              key="waveform"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="absolute inset-0"
            >
              <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0f] via-[#0a0a0f]/80 to-[#0a0a0f] z-10" />
              <div className="h-full">
                <WaveformVisualizer 
                  height={600}
                  onSeek={(time) => {
                    setCurrentTime(time);
                    audioPlayer.seek(time);
                  }}
                />
              </div>
            </motion.div>
          )}
          {viewMode === 'lyrics' && (
            <motion.div
              key="lyrics"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="absolute inset-0"
            >
              <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0f] via-[#0a0a0f]/90 to-[#0a0a0f] z-10" />
              <div className="relative z-20 h-full">
                <LyricsView />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main Content Overlay */}
      <div className="relative z-30 flex-1 flex flex-col">
        {/* View Mode Tabs - Floating */}
        <div className="pt-6 px-8">
          <motion.div
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="inline-flex items-center gap-2 bg-white/[0.05] backdrop-blur-xl rounded-full p-1.5 border border-white/[0.1]"
          >
            {(['visualizer', 'waveform', 'lyrics'] as const).map((mode) => (
              <motion.button
                key={mode}
                onClick={() => setViewMode(mode)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                  viewMode === mode
                    ? 'text-white shadow-lg'
                    : 'text-gray-400 hover:text-white'
                }`}
                style={viewMode === mode ? { 
                  backgroundColor: themeColors.accentRgba(0.3),
                  boxShadow: `0 4px 12px ${themeColors.accentRgba(0.2)}`
                } : {}}
              >
                {mode === 'visualizer' ? 'Bars' : mode === 'waveform' ? 'Waveform' : 'Lyrics'}
              </motion.button>
            ))}
          </motion.div>
        </div>

        {/* Centered Content */}
        <div className="flex-1 flex items-center justify-center px-12 pb-12">
          <div className="max-w-6xl w-full grid grid-cols-12 gap-12 items-center">
            {/* Left: Artwork */}
            <motion.div
              initial={{ x: -50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="col-span-5 flex justify-center"
            >
              <AnimatePresence mode="wait">
                {artwork ? (
                  <motion.div
                    key={artwork}
                    initial={{ scale: 0.8, opacity: 0, rotate: -5 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    exit={{ scale: 0.8, opacity: 0, rotate: 5 }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                    className="relative group"
                  >
                    <motion.div
                      animate={{
                        rotate: playbackState === 'playing' ? [0, 0.3, -0.3, 0] : 0,
                      }}
                      transition={{
                        rotate: playbackState === 'playing' ? {
                          duration: 4,
                          repeat: Infinity,
                          ease: "easeInOut"
                        } : { duration: 0.3 }
                      }}
                      className="relative"
                    >
                      <img
                        src={`data:image/jpeg;base64,${artwork}`}
                        alt={currentTrack.album}
                        className="w-full max-w-md rounded-3xl shadow-2xl"
                      />
                      <div className="absolute inset-0 rounded-3xl bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    </motion.div>
                    {/* Glow effect */}
                    <motion.div
                      animate={{
                        opacity: playbackState === 'playing' ? [0.3, 0.5, 0.3] : 0.2,
                      }}
                      transition={{
                        opacity: playbackState === 'playing' ? {
                          duration: 2,
                          repeat: Infinity,
                          ease: "easeInOut"
                        } : {}
                      }}
                      className="absolute inset-0 rounded-3xl blur-2xl -z-10"
                      style={{ backgroundColor: themeColors.accent }}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="no-artwork"
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.8, opacity: 0 }}
                    transition={{ duration: 0.5 }}
                    className="w-full max-w-md aspect-square rounded-3xl bg-white/[0.05] border border-white/[0.1] flex items-center justify-center backdrop-blur-sm"
                  >
                    <Disc3 size={96} className="text-gray-600" />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* Right: Track Info & Controls */}
            <motion.div
              initial={{ x: 50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.6, ease: "easeOut", delay: 0.1 }}
              className="col-span-7 flex flex-col justify-center space-y-8"
            >
              {/* Track Info */}
              <div className="space-y-4">
                <motion.h1
                  key={currentTrack.title}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.4 }}
                  className="text-6xl font-bold tracking-tight leading-tight"
                >
                  {currentTrack.title}
                </motion.h1>
                <motion.h2
                  key={currentTrack.artist}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.1, duration: 0.4 }}
                  className="text-3xl text-gray-300 font-medium"
                >
                  {currentTrack.artist}
                </motion.h2>
                <motion.p
                  key={currentTrack.album}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2, duration: 0.4 }}
                  className="text-xl text-gray-500"
                >
                  {currentTrack.album}
                </motion.p>
              </div>

              {/* Progress Bar */}
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="space-y-2"
              >
                <motion.input
                  type="range"
                  min="0"
                  max={duration || 100}
                  value={currentTime}
                  onChange={handleProgressChange}
                  onMouseUp={handleProgressMouseUp}
                  className="w-full h-2 bg-white/[0.1] rounded-full appearance-none cursor-pointer"
                  style={{
                    background: `linear-gradient(to right, ${themeColors.accent} 0%, ${themeColors.accent} ${(currentTime / (duration || 1)) * 100}%, rgba(255,255,255,0.1) ${(currentTime / (duration || 1)) * 100}%, rgba(255,255,255,0.1) 100%)`
                  }}
                  whileHover={{ scale: 1.02 }}
                />
                <div className="flex justify-between text-sm text-gray-400 font-mono">
                  <motion.span
                    key={currentTime}
                    initial={{ scale: 1.2 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.2 }}
                  >
                    {formatTime(currentTime)}
                  </motion.span>
                  <span>{formatTime(duration)}</span>
                </div>
              </motion.div>

              {/* Main Controls */}
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="flex items-center justify-center gap-4"
              >
                <motion.button
                  onClick={toggleShuffle}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                  className={`p-4 rounded-full transition-all ${
                    shuffle ? '' : 'text-gray-400 hover:text-white hover:bg-white/[0.05]'
                  }`}
                  style={shuffle ? { 
                    color: themeColors.accent, 
                    backgroundColor: themeColors.accentRgba(0.15) 
                  } : {}}
                >
                  <Shuffle size={24} strokeWidth={shuffle ? 2.5 : 2} />
                </motion.button>
                
                <motion.button
                  onClick={handlePrevious}
                  whileHover={{ scale: 1.1, x: -2 }}
                  whileTap={{ scale: 0.95 }}
                  className="p-4 rounded-full text-gray-400 hover:text-white hover:bg-white/[0.05] transition-all"
                >
                  <SkipBack size={28} />
                </motion.button>
                
                <motion.button
                  onClick={handlePlayPause}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="p-6 rounded-full text-white shadow-2xl transition-all"
                  style={{ 
                    backgroundColor: themeColors.accent,
                    boxShadow: `0 20px 40px ${themeColors.accentRgba(0.4)}`
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = themeColors.accentLight;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = themeColors.accent;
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
                        <Pause size={32} fill="currentColor" />
                      </motion.div>
                    ) : (
                      <motion.div
                        key="play"
                        initial={{ scale: 0, rotate: -90 }}
                        animate={{ scale: 1, rotate: 0 }}
                        exit={{ scale: 0, rotate: 90 }}
                        transition={{ duration: 0.2 }}
                      >
                        <Play size={32} fill="currentColor" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.button>
                
                <motion.button
                  onClick={handleNext}
                  whileHover={{ scale: 1.1, x: 2 }}
                  whileTap={{ scale: 0.95 }}
                  className="p-4 rounded-full text-gray-400 hover:text-white hover:bg-white/[0.05] transition-all"
                >
                  <SkipForward size={28} />
                </motion.button>
                
                <motion.button
                  onClick={cycleRepeat}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                  className={`p-4 rounded-full transition-all ${
                    repeat !== 'off' ? '' : 'text-gray-400 hover:text-white hover:bg-white/[0.05]'
                  }`}
                  style={repeat !== 'off' ? { 
                    color: themeColors.accent, 
                    backgroundColor: themeColors.accentRgba(0.15) 
                  } : {}}
                >
                  {repeat === 'one' ? <Repeat1 size={24} strokeWidth={2.5} /> : <Repeat size={24} strokeWidth={repeat !== 'off' ? 2.5 : 2} />}
                </motion.button>
              </motion.div>

              {/* Volume Control */}
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="flex items-center gap-4 max-w-md mx-auto"
              >
                <Volume2 size={20} className="text-gray-400" />
                <motion.input
                  type="range"
                  min="0"
                  max="100"
                  value={volume}
                  onChange={(e) => {
                    const newVolume = parseInt(e.target.value);
                    setVolume(newVolume);
                    audioPlayer.setVolume(newVolume / 100);
                  }}
                  className="flex-1 h-1.5 bg-white/[0.1] rounded-full appearance-none cursor-pointer"
                  style={{
                    background: `linear-gradient(to right, ${themeColors.accent} 0%, ${themeColors.accent} ${volume}%, rgba(255,255,255,0.1) ${volume}%, rgba(255,255,255,0.1) 100%)`
                  }}
                  whileHover={{ scale: 1.02 }}
                />
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
