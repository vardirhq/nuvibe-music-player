import { TrackMetadata } from '../api/tauriCommands';

class AudioPlayerService {
  private audio: HTMLAudioElement | null = null;
  private currentTrack: TrackMetadata | null = null;
  private playbackState: 'playing' | 'paused' | 'stopped' = 'stopped';
  private onStateChange?: (state: 'playing' | 'paused' | 'stopped') => void;
  private onTimeUpdate?: (time: number) => void;
  private onDurationChange?: (duration: number) => void;
  private onTrackStart?: (track: TrackMetadata) => void;
  private onTrackEnd?: () => void;

  constructor() {
    // Initialize audio element
    this.audio = new Audio();
    this.setupAudioListeners();
  }

  private setupAudioListeners() {
    if (!this.audio) return;

    this.audio.addEventListener('loadedmetadata', () => {
      console.log('[AudioPlayer] Metadata loaded, duration:', this.audio?.duration);
      this.notifyDurationChange();
    });

    this.audio.addEventListener('durationchange', () => {
      this.notifyDurationChange();
    });

    this.audio.addEventListener('timeupdate', () => {
      if (this.audio && this.onTimeUpdate) {
        this.onTimeUpdate(this.audio.currentTime * 1000); // Convert to milliseconds
      }
    });

    this.audio.addEventListener('play', () => {
      this.playbackState = 'playing';
      if (this.onStateChange) {
        this.onStateChange('playing');
      }
    });

    this.audio.addEventListener('pause', () => {
      this.playbackState = 'paused';
      if (this.onStateChange) {
        this.onStateChange('paused');
      }
    });

    this.audio.addEventListener('ended', () => {
      this.playbackState = 'stopped';
      if (this.onStateChange) {
        this.onStateChange('stopped');
      }
      if (this.onTrackEnd) {
        this.onTrackEnd();
      }
    });

    this.audio.addEventListener('error', (e) => {
      console.error('[AudioPlayer] Error:', e);
      this.playbackState = 'stopped';
      this.notifyDurationChange();
      if (this.onStateChange) {
        this.onStateChange('stopped');
      }
    });
  }

  async playTrack(track: TrackMetadata, filePath: string): Promise<void> {
    if (!this.audio) {
      throw new Error('Audio element not initialized');
    }

    console.log('[AudioPlayer] Playing track:', track.title, 'from:', filePath);

    // Stop current playback
    this.stop();

    this.currentTrack = track;

    // Use custom protocol to serve audio files in Electron
    // This bypasses security restrictions on local file access
    // Encode the path properly - encode each segment separately to preserve slashes
    const pathSegments = filePath.split('/').map(segment => encodeURIComponent(segment));
    const encodedPath = pathSegments.join('/');
    const fileUrl = `musicplayer://${encodedPath}`;
    
    console.log('[AudioPlayer] File URL:', fileUrl);
    
    try {
      this.audio.src = fileUrl;
      this.audio.load();
      
      // Wait for the audio to be ready
      await new Promise<void>((resolve, reject) => {
        if (!this.audio) {
          reject(new Error('Audio element not available'));
          return;
        }

        const onCanPlay = () => {
          this.audio?.removeEventListener('canplay', onCanPlay);
          this.audio?.removeEventListener('error', onError);
          resolve();
        };

        const onError = () => {
          this.audio?.removeEventListener('canplay', onCanPlay);
          this.audio?.removeEventListener('error', onError);
          reject(new Error('Failed to load audio file'));
        };

        this.audio.addEventListener('canplay', onCanPlay);
        this.audio.addEventListener('error', onError);
      });

      await this.audio.play();
      this.playbackState = 'playing';
      this.notifyDurationChange();
      if (this.currentTrack && this.onTrackStart) {
        this.onTrackStart(this.currentTrack);
      }
      if (this.onStateChange) {
        this.onStateChange('playing');
      }
    } catch (error) {
      console.error('[AudioPlayer] Failed to play:', error);
      this.playbackState = 'stopped';
      if (this.onStateChange) {
        this.onStateChange('stopped');
      }
      throw error;
    }
  }

  pause(): void {
    if (this.audio && this.playbackState === 'playing') {
      this.audio.pause();
      this.playbackState = 'paused';
      if (this.onStateChange) {
        this.onStateChange('paused');
      }
    }
  }

  resume(): void {
    if (this.audio && this.playbackState === 'paused') {
      this.audio.play();
      this.playbackState = 'playing';
      if (this.onStateChange) {
        this.onStateChange('playing');
      }
    }
  }

  stop(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
      this.audio.src = '';
    }
    this.playbackState = 'stopped';
    this.currentTrack = null;
    this.notifyDurationChange(0);
    if (this.onStateChange) {
      this.onStateChange('stopped');
    }
  }

  seek(ms: number): void {
    if (this.audio) {
      this.audio.currentTime = ms / 1000; // Convert to seconds
    }
  }

  setVolume(value: number): void {
    if (this.audio) {
      this.audio.volume = Math.max(0, Math.min(1, value));
    }
  }

  getCurrentTime(): number {
    return this.audio ? this.audio.currentTime * 1000 : 0; // Convert to milliseconds
  }

  getDuration(): number {
    return this.audio ? (this.audio.duration || 0) * 1000 : 0; // Convert to milliseconds
  }

  getState(): 'playing' | 'paused' | 'stopped' {
    return this.playbackState;
  }

  getCurrentTrack(): TrackMetadata | null {
    return this.currentTrack;
  }

  getAudioElement(): HTMLAudioElement | null {
    return this.audio;
  }

  setOnStateChange(callback: (state: 'playing' | 'paused' | 'stopped') => void) {
    this.onStateChange = callback;
  }

  setOnTimeUpdate(callback: (time: number) => void) {
    this.onTimeUpdate = callback;
  }

  setOnDurationChange(callback: (duration: number) => void) {
    this.onDurationChange = callback;
  }

  setOnTrackStart(callback: (track: TrackMetadata) => void) {
    this.onTrackStart = callback;
  }

  setOnTrackEnd(callback: () => void) {
    this.onTrackEnd = callback;
  }

  private notifyDurationChange(duration = this.getDuration()) {
    if (this.onDurationChange) {
      this.onDurationChange(duration);
    }
  }
}

// Export singleton instance
export const audioPlayer = new AudioPlayerService();
