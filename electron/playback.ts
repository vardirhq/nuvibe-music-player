import { app } from 'electron';
import DatabaseManager, { TrackMetadata } from './database.js';
import { spawn, execSync } from 'child_process';
import { platform } from 'os';
import { existsSync } from 'fs';

export interface NowPlayingStatus {
  track: TrackMetadata | null;
  state: 'playing' | 'paused' | 'stopped';
  current_time: number;
  duration: number;
}

export default class PlaybackEngine {
  private currentTrack: TrackMetadata | null = null;
  private playbackState: 'playing' | 'paused' | 'stopped' = 'stopped';
  private currentTime: number = 0;
  private volume: number = 1.0;
  private process: any = null;
  private startTime: number = 0;
  private pausedAt: number = 0;

  async playTrack(trackId: string, db: DatabaseManager): Promise<void> {
    this.stop();
    
    const track = db.getTrackById(trackId);
    if (!track) {
      console.error(`[Playback] Track not found: ${trackId}`);
      throw new Error('Track not found');
    }

    // Check if file exists
    if (!existsSync(track.file_path)) {
      console.error(`[Playback] File does not exist: ${track.file_path}`);
      throw new Error(`File does not exist: ${track.file_path}`);
    }

    console.log(`[Playback] Starting playback: ${track.title} - ${track.file_path}`);

    this.currentTrack = track;
    this.currentTime = 0;
    this.startTime = Date.now();
    this.playbackState = 'playing';

    // Use system audio player (platform-specific)
    const os = platform();
    let command: string;
    let args: string[];

    if (os === 'linux') {
      // Try ffplay first, then mplayer, then mpv
      if (this.commandExists('ffplay')) {
        command = 'ffplay';
        args = ['-nodisp', '-autoexit', '-loglevel', 'quiet', track.file_path];
      } else if (this.commandExists('mpv')) {
        command = 'mpv';
        args = ['--no-video', '--really-quiet', track.file_path];
      } else if (this.commandExists('mplayer')) {
        command = 'mplayer';
        args = ['-really-quiet', '-noconfig', 'all', track.file_path];
      } else {
        throw new Error('No audio player found. Please install ffplay, mpv, or mplayer.');
      }
    } else if (os === 'darwin') {
      command = 'afplay';
      args = [track.file_path];
    } else if (os === 'win32') {
      command = 'powershell';
      args = [
        '-c',
        `(New-Object Media.SoundPlayer "${track.file_path}").PlaySync()`,
      ];
    } else {
      throw new Error(`Unsupported platform: ${os}`);
    }

    try {
      this.process = spawn(command, args, {
        stdio: ['ignore', 'pipe', 'pipe'], // Capture stderr for debugging
      });

      this.process.on('error', (error: Error) => {
        console.error(`[Playback] Process error:`, error);
        this.playbackState = 'stopped';
        this.currentTrack = null;
      });

      this.process.stderr?.on('data', (data: Buffer) => {
        const error = data.toString();
        if (error.trim()) {
          console.error(`[Playback] Player error:`, error.trim());
        }
      });

      this.process.on('close', (code: number) => {
        console.log(`[Playback] Process closed with code ${code}`);
        this.playbackState = 'stopped';
        this.currentTrack = null;
      });

      console.log(`[Playback] Spawned process: ${command} ${args.join(' ')}`);
    } catch (error) {
      console.error(`[Playback] Failed to spawn process:`, error);
      this.playbackState = 'stopped';
      this.currentTrack = null;
      throw error;
    }
  }

  private commandExists(command: string): boolean {
    try {
      execSync(`which ${command}`, { stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  }

  pause(): void {
    if (this.playbackState === 'playing' && this.process) {
      this.process.kill('SIGSTOP');
      this.pausedAt = Date.now() - this.startTime;
      this.playbackState = 'paused';
    }
  }

  resume(): void {
    if (this.playbackState === 'paused' && this.process) {
      this.process.kill('SIGCONT');
      this.startTime = Date.now() - this.pausedAt;
      this.playbackState = 'playing';
    }
  }

  stop(): void {
    if (this.process) {
      this.process.kill();
      this.process = null;
    }
    this.playbackState = 'stopped';
    this.currentTrack = null;
    this.currentTime = 0;
    this.pausedAt = 0;
  }

  seek(ms: number): void {
    // Seeking would require restarting playback from the seek point
    // This is a simplified implementation
    this.currentTime = ms;
    if (this.playbackState === 'playing') {
      this.pausedAt = ms;
    }
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    // Volume control would need to be implemented per platform
  }

  getStatus(): NowPlayingStatus {
    if (this.playbackState === 'playing') {
      this.currentTime = Date.now() - this.startTime;
    } else if (this.playbackState === 'paused') {
      this.currentTime = this.pausedAt;
    }

    return {
      track: this.currentTrack,
      state: this.playbackState,
      current_time: this.currentTime,
      duration: this.currentTrack?.duration_ms || 0,
    };
  }
}


