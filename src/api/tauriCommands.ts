import { electronAPI } from './electronAPI';

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};

export interface TrackMetadata {
  id: string;
  file_path: string;
  title: string;
  artist: string;
  album: string;
  album_artist: string;
  track_number: number | null;
  duration_ms: number;
  artwork_hash: string | null;
}

export interface TrackMetadataUpdate {
  title: string;
  artist: string;
  album: string;
  album_artist: string;
  track_number: number | null;
}

export interface BulkTrackMetadataUpdate {
  artist?: string;
  album?: string;
  album_artist?: string;
  renumber_from?: number | null;
}

export interface AlbumMetadata {
  id: string;
  album: string;
  artist: string;
  album_artist: string;
  artwork_hash: string | null;
}

export interface PlaylistMetadata {
  id: string;
  name: string;
  description: string;
  created_at: number;
  track_count: number;
}

export interface AddTracksToPlaylistResult {
  added: number;
  skipped: number;
}

export interface ScanProgress {
  current_path: string;
  processed_files: number;
  imported_tracks: number;
  skipped_tracks: number;
  failed_files: number;
}

export interface ScanSummary {
  scanned_roots: string[];
  processed_files: number;
  imported_tracks: number;
  skipped_tracks: number;
  failed_files: number;
  removed_tracks: number;
  completed_at: number;
}

export interface CollectionSummary {
  track_count: number;
  album_count: number;
  artist_count: number;
  total_duration_ms: number;
  total_play_count: number;
  listened_album_count: number;
}

export interface CollectionAlbumInsight {
  album_id: string;
  album: string;
  album_artist: string;
  artwork_hash: string | null;
  track_count: number;
  total_duration_ms: number;
  play_count: number;
  last_played_at: number | null;
  reason: string;
}

export interface CollectionModule {
  id: string;
  title: string;
  description: string;
  empty_message: string;
  items: CollectionAlbumInsight[];
}

export interface CollectionDashboard {
  summary: CollectionSummary;
  modules: CollectionModule[];
  recent_activity: CollectionActivityEntry[];
}

export interface TrackListeningContext {
  track_play_count: number;
  album_play_count: number;
  artist_play_count: number;
  last_played_at: number | null;
  related_albums: CollectionAlbumInsight[];
}

export interface AlbumCollectionState {
  album_id: string;
  note: string;
  is_favorite: boolean;
  play_count: number;
  last_played_at: number | null;
  track_count: number;
  total_duration_ms: number;
}

export interface CollectionActivityEntry {
  track_id: string;
  title: string;
  artist: string;
  album: string;
  album_id: string;
  artwork_hash: string | null;
  started_at: number;
}

export interface AppSettings {
  appearance: {
    mode: 'dark' | 'light';
    accent_color: 'purple' | 'blue' | 'pink' | 'green' | 'orange' | 'red' | 'custom';
    custom_accent_color: string;
    font_scale: 'compact' | 'default' | 'relaxed';
    shell_density: 'compact' | 'default' | 'spacious';
    reduce_motion: 'system' | 'on' | 'off';
  };
  playback: {
    startup_volume: number;
    remember_last_volume: boolean;
    last_volume: number;
    default_repeat: 'off' | 'all' | 'one';
    default_shuffle: boolean;
    history_threshold: 'start' | '30s' | '50%';
    show_now_playing_bar_when_paused: boolean;
    now_playing_default_view: 'visualizer' | 'waveform' | 'lyrics';
    now_playing_memory_open: boolean;
  };
  library: {
    scan_on_startup: boolean;
    cleanup_missing_tracks: boolean;
    default_group_by: 'none' | 'album' | 'artist';
    default_sort_by: 'title' | 'artist' | 'album' | 'duration';
    remember_library_view: boolean;
  };
  collection: {
    record_listening_history: boolean;
  };
  window: {
    launch_view: 'collection' | 'library' | 'nowplaying' | 'queue' | 'albums' | 'playlists' | 'settings';
    restore_last_view: boolean;
    last_view: 'collection' | 'library' | 'nowplaying' | 'queue' | 'albums' | 'playlists' | 'settings';
    start_maximized: boolean;
    compact_title_bar: boolean;
  };
  advanced: {
    lyrics_enabled: boolean;
    performance_mode: 'auto' | 'quality' | 'efficiency';
  };
}

// Library commands
export async function scanLibrary(paths: string[]): Promise<ScanSummary> {
  return electronAPI.scanLibrary(paths);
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

export async function getAlbums(): Promise<AlbumMetadata[]> {
  return electronAPI.getAlbums();
}

export async function getTracksByAlbum(albumId: string): Promise<TrackMetadata[]> {
  return electronAPI.getTracksByAlbum(albumId);
}

export async function getPlaylists(): Promise<PlaylistMetadata[]> {
  return electronAPI.getPlaylists();
}

export async function getPlaylistTracks(playlistId: string): Promise<TrackMetadata[]> {
  return electronAPI.getPlaylistTracks(playlistId);
}

export async function createPlaylist(name: string, description?: string): Promise<PlaylistMetadata> {
  return electronAPI.createPlaylist(name, description);
}

export async function renamePlaylist(playlistId: string, name: string): Promise<void> {
  return electronAPI.renamePlaylist(playlistId, name);
}

export async function updatePlaylistDescription(playlistId: string, description: string): Promise<void> {
  return electronAPI.updatePlaylistDescription(playlistId, description);
}

export async function deletePlaylist(playlistId: string): Promise<void> {
  return electronAPI.deletePlaylist(playlistId);
}

export async function addTracksToPlaylist(playlistId: string, trackIds: string[]): Promise<AddTracksToPlaylistResult> {
  return electronAPI.addTracksToPlaylist(playlistId, trackIds);
}

export async function removeTrackFromPlaylist(playlistId: string, trackId: string): Promise<void> {
  return electronAPI.removeTrackFromPlaylist(playlistId, trackId);
}

export async function reorderPlaylistTracks(playlistId: string, trackIds: string[]): Promise<void> {
  return electronAPI.reorderPlaylistTracks(playlistId, trackIds);
}

export async function getTrackFilePath(trackId: string): Promise<string | null> {
  return electronAPI.getTrackFilePath(trackId);
}

export async function getCollectionDashboard(): Promise<CollectionDashboard> {
  return electronAPI.getCollectionDashboard();
}

export async function getTrackListeningContext(trackId: string): Promise<TrackListeningContext> {
  return electronAPI.getTrackListeningContext(trackId);
}

export async function recordPlayEvent(trackId: string): Promise<void> {
  return electronAPI.recordPlayEvent(trackId);
}

export async function getAlbumCollectionState(albumId: string): Promise<AlbumCollectionState> {
  return electronAPI.getAlbumCollectionState(albumId);
}

export async function saveAlbumCollectionState(albumId: string, note: string, isFavorite: boolean): Promise<void> {
  return electronAPI.saveAlbumCollectionState(albumId, note, isFavorite);
}

export async function getAppSettings(): Promise<AppSettings> {
  return electronAPI.getAppSettings();
}

export async function updateAppSettings(patch: DeepPartial<AppSettings>): Promise<AppSettings> {
  return electronAPI.updateAppSettings(patch);
}

export async function resetAppSettings(): Promise<AppSettings> {
  return electronAPI.resetAppSettings();
}

export async function clearArtworkCache(): Promise<void> {
  return electronAPI.clearArtworkCache();
}

export async function clearListeningHistory(): Promise<void> {
  return electronAPI.clearListeningHistory();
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
  metadata: TrackMetadataUpdate
): Promise<void> {
  if (!electronAPI.updateTrackMetadata) {
    throw new Error('updateTrackMetadata is not available. Please restart the application.');
  }
  return electronAPI.updateTrackMetadata(trackId, metadata);
}

export async function bulkUpdateTrackMetadata(
  trackIds: string[],
  updates: BulkTrackMetadataUpdate
): Promise<void> {
  if (!electronAPI.bulkUpdateTrackMetadata) {
    throw new Error('bulkUpdateTrackMetadata is not available. Please restart the application.');
  }
  return electronAPI.bulkUpdateTrackMetadata(trackIds, updates);
}
