import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePlayerStore } from '../store/playerStore';
import { CollectionAlbumInsight, getArtwork, getTrackFilePath, getTrackListeningContext, TrackListeningContext } from '../api/tauriCommands';
import { audioPlayer } from '../services/audioPlayer';
import { Play, Pause, SkipBack, SkipForward, Volume2, Shuffle, Repeat, Repeat1, Disc3, Sparkles, Radio, Clock3, PanelRightClose, PanelRightOpen } from 'lucide-react';
import AudioVisualizer from './AudioVisualizer';
import WaveformVisualizer from './WaveformVisualizer';
import LyricsView from './LyricsView';
import { useThemeColors } from '../hooks/useThemeColors';
import { useAppSettingsStore } from '../store/appSettingsStore';
import { useThemeStore } from '../store/themeStore';

export default function NowPlayingView() {
  const currentTrack = usePlayerStore((state) => state.currentTrack);
  const playbackState = usePlayerStore((state) => state.playbackState);
  const shuffle = usePlayerStore((state) => state.shuffle);
  const repeat = usePlayerStore((state) => state.repeat);
  const playbackSource = usePlayerStore((state) => state.playbackSource);
  const duration = usePlayerStore((state) => state.duration);
  const toggleShuffle = usePlayerStore((state) => state.toggleShuffle);
  const setRepeat = usePlayerStore((state) => state.setRepeat);
  const nextTrack = usePlayerStore((state) => state.nextTrack);
  const previousTrack = usePlayerStore((state) => state.previousTrack);
  
  const themeColors = useThemeColors();
  const settings = useAppSettingsStore((state) => state.settings);
  const mode = useThemeStore((state) => state.mode);

  const [artwork, setArtwork] = useState<string | null>(null);
  const [listeningContext, setListeningContext] = useState<TrackListeningContext | null>(null);
  const [viewMode, setViewMode] = useState<'visualizer' | 'waveform' | 'lyrics'>('visualizer');
  const [memoryOpen, setMemoryOpen] = useState(false);

  useEffect(() => {
    if (!settings) {
      return;
    }

    setViewMode(settings.playback.now_playing_default_view);
    setMemoryOpen(settings.playback.now_playing_memory_open);
  }, [settings?.playback.now_playing_default_view, settings?.playback.now_playing_memory_open]);

  useEffect(() => {
    if (currentTrack?.artwork_hash) {
      loadArtwork(currentTrack.artwork_hash);
    } else {
      setArtwork(null);
    }
  }, [currentTrack]);

  useEffect(() => {
    if (!currentTrack) {
      setListeningContext(null);
      return;
    }

    void getTrackListeningContext(currentTrack.id)
      .then(setListeningContext)
      .catch((error) => {
        console.error('Failed to load track listening context:', error);
        setListeningContext(null);
      });
  }, [currentTrack?.id]);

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
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="h-full min-h-full w-full grid place-items-center"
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
            className="w-32 h-32 mx-auto mb-6 rounded-full theme-panel flex items-center justify-center"
          >
            <Volume2 size={48} className="theme-text-tertiary" />
          </motion.div>
          <motion.h2
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-2xl font-semibold mb-2 theme-text-secondary"
          >
            Nothing Playing
          </motion.h2>
          <motion.p
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="theme-text-tertiary"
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
      className="h-full min-h-0 flex flex-col relative overflow-hidden"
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
              <div
                className="absolute inset-0 z-10"
                style={{
                  background: mode === 'light'
                    ? 'linear-gradient(180deg, rgba(248, 243, 234, 0.66) 0%, rgba(248, 243, 234, 0.34) 38%, rgba(248, 243, 234, 0.72) 68%, rgba(248, 243, 234, 0.92) 100%)'
                    : undefined,
                }}
              />
              <div className="absolute inset-0 z-10 theme-art-overlay" />
              <div className="h-full">
                <AudioVisualizer mode="bars" />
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
              <div
                className="absolute inset-0 z-10"
                style={{
                  background: mode === 'light'
                    ? 'linear-gradient(180deg, rgba(248, 243, 234, 0.66) 0%, rgba(248, 243, 234, 0.34) 38%, rgba(248, 243, 234, 0.72) 68%, rgba(248, 243, 234, 0.92) 100%)'
                    : undefined,
                }}
              />
              <div className="absolute inset-0 z-10 theme-art-overlay" />
              <div className="h-full">
                <WaveformVisualizer />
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
              <div
                className="absolute inset-0 z-10"
                style={{
                  background: mode === 'light'
                    ? 'linear-gradient(180deg, rgba(248, 243, 234, 0.72) 0%, rgba(248, 243, 234, 0.4) 38%, rgba(248, 243, 234, 0.76) 68%, rgba(248, 243, 234, 0.94) 100%)'
                    : undefined,
                }}
              />
              <div className="absolute inset-0 z-10 theme-art-overlay" />
              <div className="relative z-20 h-full">
                <LyricsView />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main Content Overlay */}
      <div
        className="relative z-30 h-full flex flex-col"
        style={mode === 'light' ? {
          background: 'linear-gradient(180deg, rgba(255, 251, 245, 0.36) 0%, rgba(255, 251, 245, 0.16) 24%, rgba(255, 251, 245, 0.28) 52%, rgba(255, 251, 245, 0.62) 100%)',
        } : undefined}
      >
        {/* View Mode Tabs - Floating */}
        <div className="pt-6 px-8">
          <div className="flex items-center justify-between gap-4">
            <motion.div
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="inline-flex items-center gap-2 theme-panel backdrop-blur-xl rounded-full p-1.5"
              style={mode === 'light' ? { backgroundColor: 'rgba(255, 251, 245, 0.76)' } : undefined}
            >
              {(['visualizer', 'waveform', 'lyrics'] as const).map((mode) => (
                <motion.button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                    viewMode === mode
                    ? 'theme-text-primary shadow-lg'
                    : 'theme-text-secondary hover:text-[color:var(--text-primary)]'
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

            {listeningContext ? (
              <motion.button
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setMemoryOpen((open) => !open)}
                className="inline-flex items-center gap-2 rounded-full theme-panel px-4 py-2 text-sm font-medium theme-text-secondary backdrop-blur-xl transition-colors hover:text-[color:var(--text-primary)]"
                style={mode === 'light' ? { backgroundColor: 'rgba(255, 251, 245, 0.76)' } : undefined}
              >
                {memoryOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
                Collection Memory
              </motion.button>
            ) : null}
          </div>
        </div>

        {/* Centered Content */}
        <div className="flex-1 px-12 pt-6 pb-24 flex items-center justify-center">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-12 gap-8 xl:gap-10 items-center">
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
                        className="w-full max-w-sm rounded-3xl shadow-2xl xl:max-w-md"
                      />
                      <div className="absolute inset-0 rounded-3xl theme-art-overlay opacity-0 group-hover:opacity-100 transition-opacity" />
                    </motion.div>
                    {/* Glow effect */}
                    <motion.div
                      animate={{
                        opacity: playbackState === 'playing'
                          ? (mode === 'light' ? [0.12, 0.18, 0.12] : [0.3, 0.5, 0.3])
                          : mode === 'light' ? 0.1 : 0.2,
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
                    className="aspect-square w-full max-w-sm rounded-3xl theme-panel backdrop-blur-sm flex items-center justify-center xl:max-w-md"
                  >
                    <Disc3 size={96} className="theme-text-tertiary" />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* Right: Track Info & Controls */}
            <motion.div
              initial={{ x: 50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.6, ease: "easeOut", delay: 0.1 }}
              className="col-span-7 flex flex-col justify-center space-y-5 xl:space-y-6"
            >
              {/* Track Info */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center gap-2 rounded-full theme-pill px-3 py-1 text-xs uppercase tracking-[0.22em] theme-text-secondary">
                    <Sparkles size={12} />
                    {formatPlaybackSource(playbackSource)}
                  </div>
                  <div className="rounded-full theme-pill px-3 py-1 text-xs theme-text-secondary">
                    {formatTime(duration)} total
                  </div>
                </div>
                <div
                  className="rounded-3xl theme-panel p-5 backdrop-blur-sm"
                  style={mode === 'light' ? { backgroundColor: 'rgba(255, 251, 245, 0.72)' } : undefined}
                >
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <div className="mb-2 flex items-center gap-2 theme-text-tertiary">
                        <Radio size={14} />
                        Source
                      </div>
                      <div className="theme-text-primary">{formatPlaybackSource(playbackSource)}</div>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center gap-2 theme-text-tertiary">
                        <Clock3 size={14} />
                        Duration
                      </div>
                      <div className="theme-text-primary">{formatTime(duration)}</div>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center gap-2 theme-text-tertiary">
                        <Disc3 size={14} />
                        Album
                      </div>
                      <div className="truncate theme-text-primary">{currentTrack.album}</div>
                    </div>
                  </div>
                </div>
                <motion.h1
                  key={currentTrack.title}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.4 }}
                  className="text-5xl font-bold tracking-tight leading-tight xl:text-6xl"
                  style={mode === 'light' ? { color: '#201c18' } : undefined}
                >
                  {currentTrack.title}
                </motion.h1>
                <motion.h2
                  key={currentTrack.artist}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.1, duration: 0.4 }}
                  className="text-2xl theme-text-secondary font-medium xl:text-3xl"
                >
                  {currentTrack.artist}
                </motion.h2>
                <motion.p
                  key={currentTrack.album}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2, duration: 0.4 }}
                  className="text-xl theme-text-tertiary"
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
                <PlaybackProgress accent={themeColors.accent} />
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
                    shuffle ? '' : 'theme-text-secondary hover:text-[color:var(--text-primary)] theme-hover-surface'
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
                  className="p-4 rounded-full theme-text-secondary hover:text-[color:var(--text-primary)] theme-hover-surface transition-all"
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
                    boxShadow: mode === 'light'
                      ? `0 18px 30px ${themeColors.accentRgba(0.24)}`
                      : `0 20px 40px ${themeColors.accentRgba(0.4)}`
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
                  className="p-4 rounded-full theme-text-secondary hover:text-[color:var(--text-primary)] theme-hover-surface transition-all"
                >
                  <SkipForward size={28} />
                </motion.button>
                
                <motion.button
                  onClick={cycleRepeat}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                  className={`p-4 rounded-full transition-all ${
                    repeat !== 'off' ? '' : 'theme-text-secondary hover:text-[color:var(--text-primary)] theme-hover-surface'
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
                <VolumeSlider accent={themeColors.accent} />
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>

      {listeningContext ? (
        <AnimatePresence>
          {memoryOpen && (
            <motion.div
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 24, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="absolute right-8 top-24 z-40 w-[22rem]"
            >
              <ListeningContextPanel
                context={listeningContext}
                accent={themeColors.accent}
                compact
              />
            </motion.div>
          )}
        </AnimatePresence>
      ) : null}
    </motion.div>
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

function PlaybackProgress({ accent }: { accent: string }) {
  const currentTime = usePlayerStore((state) => state.currentTime);
  const duration = usePlayerStore((state) => state.duration);
  const setCurrentTime = usePlayerStore((state) => state.setCurrentTime);
  const [isDragging, setIsDragging] = useState(false);

  const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCurrentTime(parseInt(e.target.value, 10));
    setIsDragging(true);
  };

  const commitSeek = () => {
    if (!isDragging) {
      return;
    }

    try {
      audioPlayer.seek(currentTime);
    } catch (error) {
      console.error('Failed to seek:', error);
    } finally {
      setIsDragging(false);
    }
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <>
      <motion.input
        type="range"
        min="0"
        max={duration || 100}
        value={Math.min(currentTime, duration || currentTime)}
        onChange={handleProgressChange}
        onMouseUp={commitSeek}
        onTouchEnd={commitSeek}
        className="w-full h-2 rounded-full appearance-none cursor-pointer"
        style={{
          background: `linear-gradient(to right, ${accent} 0%, ${accent} ${progress}%, rgba(255,255,255,0.1) ${progress}%, rgba(255,255,255,0.1) 100%)`
        }}
        whileHover={{ scale: 1.02 }}
      />
      <div className="flex justify-between text-sm theme-text-secondary font-mono">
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
    </>
  );
}

function VolumeSlider({ accent }: { accent: string }) {
  const volume = usePlayerStore((state) => state.volume);
  const setVolume = usePlayerStore((state) => state.setVolume);

  return (
    <>
      <Volume2 size={20} className="theme-text-secondary" />
      <motion.input
        type="range"
        min="0"
        max="100"
        value={volume}
        onChange={(e) => {
          const newVolume = parseInt(e.target.value, 10);
          setVolume(newVolume);
          audioPlayer.setVolume(newVolume / 100);
        }}
        className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer"
        style={{
          background: `linear-gradient(to right, ${accent} 0%, ${accent} ${volume}%, rgba(255,255,255,0.1) ${volume}%, rgba(255,255,255,0.1) 100%)`
        }}
        whileHover={{ scale: 1.02 }}
      />
    </>
  );
}

function ListeningContextPanel({
  context,
  accent,
  compact = false,
}: {
  context: TrackListeningContext;
  accent: string;
  compact?: boolean;
}) {
  const relatedAlbums = compact ? context.related_albums.slice(0, 2) : context.related_albums;

  return (
    <div className="rounded-3xl theme-panel-overlay p-4 backdrop-blur-xl shadow-2xl">
      <div className="mb-3 flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] theme-text-tertiary">
        <Sparkles size={12} />
        Collection Memory
      </div>
      <div className="grid gap-3">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <InsightStat label="Track Plays" value={context.track_play_count.toString()} />
          <InsightStat label="Album Plays" value={context.album_play_count.toString()} />
          <InsightStat label="Artist Plays" value={context.artist_play_count.toString()} />
          <InsightStat
            label="Last Visit"
            value={context.last_played_at ? formatContextDate(context.last_played_at) : 'First spin'}
          />
        </div>
        <div>
          <div className="mb-2 text-[11px] uppercase tracking-[0.18em] theme-text-tertiary">Nearby albums</div>
          {relatedAlbums.length === 0 ? (
            <div className="rounded-2xl border border-dashed theme-dashed px-4 py-4 text-sm theme-text-tertiary">
              This is the first remembered corner of this artist in your room.
            </div>
          ) : (
            <div className="space-y-2.5">
              {relatedAlbums.map((album) => (
                <RelatedAlbumRow
                  key={album.album_id}
                  album={album}
                  accent={accent}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function InsightStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl theme-panel px-4 py-3">
      <div className="text-[11px] uppercase tracking-[0.16em] theme-text-tertiary">{label}</div>
      <div className="mt-1.5 text-lg font-semibold theme-text-primary">{value}</div>
    </div>
  );
}

function RelatedAlbumRow({
  album,
  accent,
}: {
  album: CollectionAlbumInsight;
  accent: string;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl theme-panel px-4 py-3">
      <div className="min-w-0">
        <div className="truncate text-sm font-medium theme-text-primary">{album.album}</div>
        <div className="mt-1 truncate text-xs theme-text-tertiary">{album.reason}</div>
      </div>
      <div
        className="ml-4 rounded-full px-3 py-1 text-xs font-medium"
        style={{ backgroundColor: `${accent}22`, color: accent }}
      >
        {album.play_count > 0 ? `${album.play_count} listens` : 'unplayed'}
      </div>
    </div>
  );
}

function formatContextDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
