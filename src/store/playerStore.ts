import { create } from 'zustand';
import { TrackMetadata } from '../api/tauriCommands';

export type RepeatMode = 'off' | 'all' | 'one';
export type PlaybackState = 'playing' | 'paused' | 'stopped';
export type PlaybackSource = 'library' | 'queue' | 'playlist' | null;

interface PlayerState {
  // Current playback
  currentTrack: TrackMetadata | null;
  playbackState: PlaybackState;
  currentTime: number; // in milliseconds
  duration: number; // in milliseconds
  volume: number; // 0-100
  
  // Queue
  queue: TrackMetadata[];
  queueIndex: number;
  
  // Playback source tracking
  playbackSource: PlaybackSource;
  sourceTracks: TrackMetadata[]; // Tracks from the source (library, queue, or playlist)
  sourceIndex: number; // Current index in source tracks
  
  // Playback modes
  shuffle: boolean;
  repeat: RepeatMode;
  
  // Actions
  setCurrentTrack: (track: TrackMetadata | null) => void;
  setPlaybackState: (state: PlaybackState) => void;
  setCurrentTime: (time: number) => void;
  setDuration: (duration: number) => void;
  setVolume: (volume: number) => void;
  setQueue: (tracks: TrackMetadata[]) => void;
  addToQueue: (tracks: TrackMetadata[]) => void;
  setQueueIndex: (index: number) => void;
  setPlaybackSource: (source: PlaybackSource, tracks: TrackMetadata[], index: number) => void;
  toggleShuffle: () => void;
  setShuffle: (shuffle: boolean) => void;
  setRepeat: (mode: RepeatMode) => void;
  nextTrack: () => Promise<boolean>; // Returns true if next track was found and set
  previousTrack: () => Promise<boolean>; // Returns true if previous track was found and set
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentTrack: null,
  playbackState: 'stopped',
  currentTime: 0,
  duration: 0,
  volume: 100,
  queue: [],
  queueIndex: -1,
  playbackSource: null,
  sourceTracks: [],
  sourceIndex: -1,
  shuffle: false,
  repeat: 'off',
  
  setCurrentTrack: (track) => set({
    currentTrack: track,
    currentTime: 0,
    duration: track?.duration_ms ?? 0,
  }),
  setPlaybackState: (state) => set({ playbackState: state }),
  setCurrentTime: (time) => set({ currentTime: time }),
  setDuration: (duration) => set({ duration }),
  setVolume: (volume) => set({ volume }),
  setQueue: (tracks) => set({ queue: tracks, queueIndex: 0 }),
  addToQueue: (tracks) => set((state) => ({ queue: [...state.queue, ...tracks] })),
  setQueueIndex: (index) => set({ queueIndex: index }),
  setPlaybackSource: (source, tracks, index) => set({ 
    playbackSource: source, 
    sourceTracks: tracks, 
    sourceIndex: index 
  }),
  toggleShuffle: () => set((state) => ({ shuffle: !state.shuffle })),
  setShuffle: (shuffle) => set({ shuffle }),
  setRepeat: (mode) => set({ repeat: mode }),
  
  nextTrack: async () => {
    const { queue, queueIndex, currentTrack, playbackSource, sourceTracks, sourceIndex, shuffle, repeat } = get();
    
    if (repeat === 'one') {
      // Stay on same track
      return false;
    }
    
    // Priority 1: Queue always has priority if it has tracks
    if (queue.length > 0) {
      // Check if currentTrack is actually in the queue
      const currentTrackInQueue = currentTrack && queue.some(t => t.id === currentTrack.id);
      
      // If queueIndex is invalid OR current track is not in the queue, start from the beginning
      let currentQueueIndex = queueIndex;
      if (currentQueueIndex < 0 || currentQueueIndex >= queue.length || !currentTrackInQueue) {
        // Start from beginning of queue
        set({ 
          queueIndex: 0, 
          currentTrack: queue[0],
          // Update source if queue is the source
          ...(playbackSource === 'queue' ? { sourceIndex: 0 } : {})
        });
        return true;
      }
      
      // We have a valid queueIndex and current track is in queue, calculate next
      let nextQueueIndex = currentQueueIndex + 1;
      
      if (shuffle) {
        nextQueueIndex = Math.floor(Math.random() * queue.length);
      } else if (nextQueueIndex >= queue.length) {
        if (repeat === 'all') {
          nextQueueIndex = 0;
        } else {
          // End of queue, fall through to source (if not queue itself)
          if (playbackSource === 'queue') {
            return false; // Queue is the source and we've reached the end
          }
          // Queue is done, but we have a source to continue from
          // Fall through to source logic below
        }
      }
      
      // If we have a valid next queue index, play from queue
      if (nextQueueIndex >= 0 && nextQueueIndex < queue.length) {
        set({ 
          queueIndex: nextQueueIndex, 
          currentTrack: queue[nextQueueIndex],
          // Update source if queue is the source
          ...(playbackSource === 'queue' ? { sourceIndex: nextQueueIndex } : {})
        });
        return true;
      }
    }
    
    // Priority 2: Continue from source (library or playlist)
    // Only if queue is empty or we've reached the end of queue
    // Don't continue from source if source is queue (already handled above)
    if (playbackSource && playbackSource !== 'queue' && sourceTracks.length > 0 && sourceIndex >= 0) {
      let nextSourceIndex = sourceIndex + 1;
      
      if (shuffle) {
        nextSourceIndex = Math.floor(Math.random() * sourceTracks.length);
      } else if (nextSourceIndex >= sourceTracks.length) {
        if (repeat === 'all') {
          nextSourceIndex = 0;
        } else {
          return false; // End of source
        }
      }
      
      if (nextSourceIndex < sourceTracks.length) {
        const nextTrack = sourceTracks[nextSourceIndex];
        set({ 
          sourceIndex: nextSourceIndex,
          currentTrack: nextTrack
        });
        return true;
      }
    }
    
    return false;
  },
  
  previousTrack: async () => {
    const { queue, queueIndex, playbackSource, sourceTracks, sourceIndex, shuffle, repeat } = get();
    
    // Priority 1: Queue always has priority if it has tracks and we're within queue bounds
    if (queue.length > 0 && queueIndex >= 0 && queueIndex < queue.length) {
      let prevQueueIndex = queueIndex - 1;
      
      if (shuffle) {
        prevQueueIndex = Math.floor(Math.random() * queue.length);
      } else if (prevQueueIndex < 0) {
        if (repeat === 'all') {
          prevQueueIndex = queue.length - 1;
        } else {
          // Beginning of queue, fall through to source (if not queue itself)
          if (playbackSource === 'queue') {
            return false; // Queue is the source and we've reached the beginning
          }
        }
      }
      
      if (prevQueueIndex >= 0) {
        set({ 
          queueIndex: prevQueueIndex, 
          currentTrack: queue[prevQueueIndex],
          // Update source if queue is the source
          ...(playbackSource === 'queue' ? { sourceIndex: prevQueueIndex } : {})
        });
        return true;
      }
    }
    
    // Priority 2: Continue from source (library or playlist)
    // Only if queue is empty or we've reached the beginning of queue
    // Don't continue from source if source is queue (already handled above)
    if (playbackSource && playbackSource !== 'queue' && sourceTracks.length > 0 && sourceIndex >= 0) {
      let prevSourceIndex = sourceIndex - 1;
      
      if (shuffle) {
        prevSourceIndex = Math.floor(Math.random() * sourceTracks.length);
      } else if (prevSourceIndex < 0) {
        if (repeat === 'all') {
          prevSourceIndex = sourceTracks.length - 1;
        } else {
          return false; // Beginning of source
        }
      }
      
      if (prevSourceIndex >= 0) {
        const prevTrack = sourceTracks[prevSourceIndex];
        set({ 
          sourceIndex: prevSourceIndex,
          currentTrack: prevTrack
        });
        return true;
      }
    }
    
    return false;
  },
}));
