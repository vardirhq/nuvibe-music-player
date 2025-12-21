import { useEffect, useRef } from 'react';
import { usePlayerStore } from '../store/playerStore';
import { audioPlayer } from '../services/audioPlayer';
import { getTrackFilePath } from '../api/tauriCommands';

/**
 * Centralized audio player hook that manages playback state
 * This should only be used once at the app level to avoid conflicts
 */
export function useAudioPlayer() {
  const {
    currentTrack,
    setPlaybackState,
    setCurrentTime,
    nextTrack,
    repeat,
  } = usePlayerStore();

  const isPlayingRef = useRef(false);
  const isInitializedRef = useRef(false);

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

    audioPlayer.setOnTrackEnd(async () => {
      const { repeat } = usePlayerStore.getState();
      
      // nextTrack now handles source-aware playback with queue priority
      const hasNext = await nextTrack();
      if (hasNext) {
        const updatedTrack = usePlayerStore.getState().currentTrack;
        if (updatedTrack) {
          playTrack(updatedTrack);
        }
      } else if (repeat === 'all') {
        // If repeat all is on, try again (nextTrack should handle looping)
        const hasNextAfterRepeat = await nextTrack();
        if (hasNextAfterRepeat) {
          const updatedTrack = usePlayerStore.getState().currentTrack;
          if (updatedTrack) {
            playTrack(updatedTrack);
          }
        }
      }
    });

    // Also sync time periodically to ensure it updates even if events are missed
    const timeSyncInterval = setInterval(() => {
      if (audioPlayer.getState() === 'playing') {
        const currentTime = audioPlayer.getCurrentTime();
        setCurrentTime(currentTime);
      }
    }, 100);

    // Don't cleanup - these listeners should persist for the app lifetime
    // The cleanup will only happen when the app unmounts
    return () => {
      console.log('[useAudioPlayer] App unmounting, cleaning up');
      clearInterval(timeSyncInterval);
    };
  }, [setPlaybackState, setCurrentTime, nextTrack, repeat]);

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

  const playTrack = async (track: typeof currentTrack) => {
    if (!track) return;
    
    try {
      isPlayingRef.current = true;
      const filePath = await getTrackFilePath(track.id);
      if (!filePath) {
        throw new Error('File path not found for track');
      }
      await audioPlayer.playTrack(track, filePath);
      isPlayingRef.current = false;
    } catch (error) {
      console.error('[useAudioPlayer] Failed to play track:', error);
      isPlayingRef.current = false;
    }
  };

  return { playTrack };
}

