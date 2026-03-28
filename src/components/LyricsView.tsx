import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { usePlayerStore } from '../store/playerStore';
import { electronAPI } from '../api/electronAPI';
import { useAppSettingsStore } from '../store/appSettingsStore';

interface LyricLine {
  time: number; // in milliseconds
  text: string;
}

export default function LyricsView() {
  const { currentTrack, currentTime } = usePlayerStore();
  const settings = useAppSettingsStore((state) => state.settings);
  const [lyrics, setLyrics] = useState<LyricLine[]>([]);
  const [currentLineIndex, setCurrentLineIndex] = useState<number>(-1);
  const [isLoading, setIsLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const currentLineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (currentTrack) {
      loadLyrics();
    } else {
      setLyrics([]);
      setCurrentLineIndex(-1);
    }
  }, [currentTrack, settings?.advanced.lyrics_enabled]);

  useEffect(() => {
    if (lyrics.length === 0) return;

    // Find current line based on time
    const currentMs = currentTime;
    let newIndex = -1;

    for (let i = 0; i < lyrics.length; i++) {
      if (lyrics[i].time <= currentMs) {
        newIndex = i;
      } else {
        break;
      }
    }

    if (newIndex !== currentLineIndex) {
      setCurrentLineIndex(newIndex);
      
      // Scroll to current line
      if (currentLineRef.current && containerRef.current) {
        const container = containerRef.current;
        const line = currentLineRef.current;
        const containerHeight = container.clientHeight;
        const lineTop = line.offsetTop;
        const lineHeight = line.clientHeight;
        const scrollPosition = lineTop - containerHeight / 2 + lineHeight / 2;
        
        container.scrollTo({
          top: scrollPosition,
          behavior: 'smooth'
        });
      }
    }
  }, [currentTime, lyrics, currentLineIndex]);

  async function loadLyrics() {
    if (!currentTrack) return;
    if (!settings?.advanced.lyrics_enabled) {
      setLyrics([]);
      return;
    }

    setIsLoading(true);
    try {
      // Try to fetch from API
      await fetchLyricsFromAPI();
    } catch (error) {
      console.error('Failed to load lyrics:', error);
      setLyrics([]);
    } finally {
      setIsLoading(false);
    }
  }

  async function fetchLyricsFromAPI() {
    if (!currentTrack) return;

    try {
      console.log('[LyricsView] Fetching lyrics for:', currentTrack.artist, '-', currentTrack.title);
      
      // Use IPC to fetch lyrics (bypasses CORS)
      const result = await electronAPI.fetchLyrics(currentTrack.artist, currentTrack.title);
      
      console.log('[LyricsView] API response:', result);
      
      if (result.success && result.lyrics) {
        // Parse plain text lyrics (not synchronized)
        const lines = result.lyrics.split('\n').filter((line: string) => line.trim() && !line.trim().startsWith('['));
        if (lines.length > 0) {
          const parsedLyrics: LyricLine[] = lines.map((line: string, index: number) => ({
            time: index * 3000, // 3 seconds per line (rough estimate)
            text: line.trim()
          }));
          console.log('[LyricsView] Parsed lyrics:', parsedLyrics.length, 'lines');
          setLyrics(parsedLyrics);
          return;
        }
      } else {
        console.log('[LyricsView] Lyrics not found for this track');
      }
      
      // If we get here, no lyrics were found
      setLyrics([]);
    } catch (error) {
      console.error('[LyricsView] Failed to fetch lyrics from API:', error);
      setLyrics([]);
    }
  }

  if (!currentTrack) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="theme-text-tertiary">No track playing</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-t-transparent rounded-full"
          style={{ borderColor: 'var(--accent-color)' }}
        />
      </div>
    );
  }

  if (!settings?.advanced.lyrics_enabled) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <p className="mb-2 theme-text-secondary">Lyrics are disabled</p>
          <p className="text-xs theme-text-tertiary">
            Re-enable lyrics fetching in Settings to load them here
          </p>
        </div>
      </div>
    );
  }

  if (lyrics.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <p className="mb-2 theme-text-secondary">No lyrics available</p>
          <p className="text-xs theme-text-tertiary">
            Lyrics will appear here if available
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-full overflow-auto px-8 py-12"
      style={{ scrollBehavior: 'smooth' }}
    >
      <div className="max-w-2xl mx-auto space-y-4">
        {lyrics.map((line, index) => {
          const isActive = index === currentLineIndex;
          const isPast = index < currentLineIndex;
          
          return (
            <motion.div
              key={index}
              ref={isActive ? currentLineRef : null}
              initial={{ opacity: 0, y: 20 }}
              animate={{ 
                opacity: isActive ? 1 : (isPast ? 0.4 : 0.6),
                scale: isActive ? 1.05 : 1,
                y: 0
              }}
              transition={{ duration: 0.3 }}
              className={`text-center transition-all duration-300 ${
                isActive
                  ? 'theme-text-primary text-2xl font-semibold'
                  : isPast
                  ? 'theme-text-tertiary text-lg'
                  : 'theme-text-secondary text-lg'
              }`}
            >
              {line.text}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
