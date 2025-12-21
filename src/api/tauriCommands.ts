import { electronAPI } from './electronAPI';

export interface TrackMetadata {
  id: string;
  file_path: string;
  title: string;
  artist: string;
  album: string;
  track_number: number | null;
  duration_ms: number;
  artwork_hash: string | null;
}

export interface NowPlayingStatus {
  track: TrackMetadata | null;
  state: 'playing' | 'paused' | 'stopped';
  current_time: number;
  duration: number;
}

// Library commands
export async function scanLibrary(paths: string[]): Promise<void> {
  return electronAPI.scanLibrary(paths);
}

// Playback commands
export async function playTrack(trackId: string): Promise<void> {
  return electronAPI.playTrack(trackId);
}

export async function pausePlayback(): Promise<void> {
  return electronAPI.pausePlayback();
}

export async function resumePlayback(): Promise<void> {
  return electronAPI.resumePlayback();
}

export async function stopPlayback(): Promise<void> {
  return electronAPI.stopPlayback();
}

export async function seek(ms: number): Promise<void> {
  return electronAPI.seek(ms);
}

export async function setVolume(value: number): Promise<void> {
  return electronAPI.setVolume(value);
}

export async function getNowPlaying(): Promise<NowPlayingStatus> {
  return electronAPI.getNowPlaying();
}

export async function nextTrack(): Promise<void> {
  // Handled by frontend queue management
  return Promise.resolve();
}

export async function prevTrack(): Promise<void> {
  // Handled by frontend queue management
  return Promise.resolve();
}

// Artwork commands
export async function getArtwork(hash: string): Promise<string | null> {
  return electronAPI.getArtwork(hash);
}

// Library queries
export async function getTracks(): Promise<TrackMetadata[]> {
  return electronAPI.getTracks();
}

export async function getAlbums(): Promise<any[]> {
  return electronAPI.getAlbums();
}

export async function getTracksByAlbum(albumId: string): Promise<TrackMetadata[]> {
  return electronAPI.getTracksByAlbum(albumId);
}

export async function getPlaylists(): Promise<any[]> {
  return electronAPI.getPlaylists();
}

export async function getTrackFilePath(trackId: string): Promise<string | null> {
  return electronAPI.getTrackFilePath(trackId);
}

// Library folders
export async function getLibraryFolders(): Promise<string[]> {
  return electronAPI.getLibraryFolders();
}

export async function setLibraryFolders(paths: string[]): Promise<void> {
  return electronAPI.setLibraryFolders(paths);
}

export async function addLibraryFolder(path: string): Promise<void> {
  return electronAPI.addLibraryFolder(path);
}

export async function removeLibraryFolder(path: string): Promise<void> {
  return electronAPI.removeLibraryFolder(path);
}

// Metadata editing
export async function updateTrackMetadata(
  trackId: string,
  metadata: { title: string; artist: string; album: string; track_number: number | null }
): Promise<void> {
  if (!electronAPI.updateTrackMetadata) {
    throw new Error('updateTrackMetadata is not available. Please restart the application.');
  }
  return electronAPI.updateTrackMetadata(trackId, metadata);
}

export async function bulkUpdateTrackMetadata(
  trackIds: string[],
  updates: { artist?: string; album?: string }
): Promise<void> {
  if (!electronAPI.bulkUpdateTrackMetadata) {
    throw new Error('bulkUpdateTrackMetadata is not available. Please restart the application.');
  }
  return electronAPI.bulkUpdateTrackMetadata(trackIds, updates);
}

