import { useEffect, useRef } from 'react';
import { usePlayerStore } from '../store/playerStore';
import { audioPlayer } from '../services/audioPlayer';
import { getTrackFilePath, recordPlayEvent } from '../api/tauriCommands';
import { useAppSettingsStore } from '../store/appSettingsStore';

/**
 * Centralized audio player hook that manages playback state
 * This should only be used once at the app level to avoid conflicts
 */
export function useAudioPlayer() {
  const {
    currentTrack,
    currentTime,
    duration,
    setPlaybackState,
    setCurrentTime,
    setDuration,
    nextTrack,
  } = usePlayerStore();
  const settings = useAppSettingsStore((state) => state.settings);

  const isPlayingRef = useRef(false);
  const isInitializedRef = useRef(false);
  const recordedTrackIdRef = useRef<string | null>(null);

  // Initialize audio player listeners once - this should never cleanup
  useEffect(() => {
    if (isInitializedRef.current) return;
    isInitializedRef.current = true;

    console.log('[useAudioPlayer] Setting up audio player listeners');

    audioPlayer.setOnStateChange((state) => {
      setPlaybackState(state);
    });

    audioPlayer.setOnTimeUpdate((time) => {
      setCurrentTime(time);
    });

    audioPlayer.setOnDurationChange((duration) => {
      setDuration(duration || usePlayerStore.getState().currentTrack?.duration_ms || 0);
    });

    audioPlayer.setOnTrackStart((track) => {
      recordedTrackIdRef.current = settings?.playback.history_threshold === 'start' && settings.collection.record_listening_history
        ? track.id
        : null;

      if (settings?.collection.record_listening_history && settings.playback.history_threshold === 'start') {
        void recordPlayEvent(track.id);
      }
    });

    audioPlayer.setOnTrackEnd(async () => {
      // nextTrack now handles source-aware playback with queue priority
      const hasNext = await nextTrack();
      if (hasNext) {
        const updatedTrack = usePlayerStore.getState().currentTrack;
        if (updatedTrack) {
          playTrack(updatedTrack);
        }
      }
    });

    // Don't cleanup - these listeners should persist for the app lifetime
    // The cleanup will only happen when the app unmounts
    return () => {
      console.log('[useAudioPlayer] App unmounting, cleaning up');
    };
  }, [setPlaybackState, setCurrentTime, setDuration, nextTrack, settings?.collection.record_listening_history, settings?.playback.history_threshold]);

  // Play track when currentTrack changes (but only if not already playing the same track)
  useEffect(() => {
    if (!currentTrack) return;
    
    // Check if we're already playing this track
    const currentPlayingTrack = audioPlayer.getCurrentTrack();
    if (currentPlayingTrack?.id === currentTrack.id) {
      console.log('[useAudioPlayer] Already playing this track, skipping auto-play');
      // Still sync the state to make sure UI is correct
      const currentState = audioPlayer.getState();
      if (currentState !== usePlayerStore.getState().playbackState) {
        setPlaybackState(currentState);
      }
      return;
    }

    // Only auto-play if we're not in the middle of a manual play operation
    if (!isPlayingRef.current) {
      console.log('[useAudioPlayer] Auto-playing track:', currentTrack.title);
      playTrack(currentTrack);
    }
  }, [currentTrack?.id, setPlaybackState]);

  useEffect(() => {
    if (!currentTrack || !settings?.collection.record_listening_history) {
      return;
    }

    if (recordedTrackIdRef.current === currentTrack.id) {
      return;
    }

    const threshold = settings.playback.history_threshold;
    let shouldRecord = false;

    if (threshold === '30s') {
      shouldRecord = currentTime >= 30_000;
    } else if (threshold === '50%') {
      shouldRecord = duration > 0 && currentTime >= duration * 0.5;
    }

    if (!shouldRecord) {
      return;
    }

    recordedTrackIdRef.current = currentTrack.id;
    void recordPlayEvent(currentTrack.id);
  }, [currentTrack?.id, currentTime, duration, settings?.collection.record_listening_history, settings?.playback.history_threshold]);

  const playTrack = async (track: typeof currentTrack) => {
    if (!track) return;
    
    try {
      isPlayingRef.current = true;
      const filePath = await getTrackFilePath(track.id);
      if (!filePath) {
        throw new Error('File path not found for track');
      }
      setDuration(track.duration_ms || 0);
      await audioPlayer.playTrack(track, filePath);
      isPlayingRef.current = false;
    } catch (error) {
      console.error('[useAudioPlayer] Failed to play track:', error);
      isPlayingRef.current = false;
    }
  };

  return { playTrack };
}
