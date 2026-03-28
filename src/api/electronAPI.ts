import type {
  AddTracksToPlaylistResult,
  AlbumMetadata,
  AlbumCollectionState,
  AppSettings,
  CollectionDashboard,
  DeepPartial,
  PlaylistMetadata,
  ScanProgress,
  ScanSummary,
  BulkTrackMetadataUpdate,
  TrackListeningContext,
  TrackMetadata,
  TrackMetadataUpdate,
} from './tauriCommands';

// Type definitions for Electron API exposed via preload
export interface ElectronAPI {
  // Library
  scanLibrary: (paths: string[]) => Promise<ScanSummary>;
  getTracks: () => Promise<TrackMetadata[]>;
  getAlbums: () => Promise<AlbumMetadata[]>;
  getTracksByAlbum: (albumId: string) => Promise<TrackMetadata[]>;
  getPlaylists: () => Promise<PlaylistMetadata[]>;
  getPlaylistTracks: (playlistId: string) => Promise<TrackMetadata[]>;
  getTrackFilePath: (trackId: string) => Promise<string | null>;
  getCollectionDashboard: () => Promise<CollectionDashboard>;
  getTrackListeningContext: (trackId: string) => Promise<TrackListeningContext>;
  recordPlayEvent: (trackId: string) => Promise<void>;
  getAlbumCollectionState: (albumId: string) => Promise<AlbumCollectionState>;
  saveAlbumCollectionState: (albumId: string, note: string, isFavorite: boolean) => Promise<void>;
  getAppSettings: () => Promise<AppSettings>;
  updateAppSettings: (patch: DeepPartial<AppSettings>) => Promise<AppSettings>;
  resetAppSettings: () => Promise<AppSettings>;
  clearArtworkCache: () => Promise<void>;
  clearListeningHistory: () => Promise<void>;
  createPlaylist: (name: string, description?: string) => Promise<PlaylistMetadata>;
  renamePlaylist: (playlistId: string, name: string) => Promise<void>;
  updatePlaylistDescription: (playlistId: string, description: string) => Promise<void>;
  deletePlaylist: (playlistId: string) => Promise<void>;
  addTracksToPlaylist: (playlistId: string, trackIds: string[]) => Promise<AddTracksToPlaylistResult>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  reorderPlaylistTracks: (playlistId: string, trackIds: string[]) => Promise<void>;
  onScanProgress: (callback: (progress: ScanProgress) => void) => () => void;

  // Artwork
  getArtwork: (hash: string) => Promise<string | null>;
  
  // Dialog
  openFolderDialog: () => Promise<string | null>;
  
  // Library folders
  getLibraryFolders: () => Promise<string[]>;
  setLibraryFolders: (paths: string[]) => Promise<void>;
  addLibraryFolder: (path: string) => Promise<void>;
  removeLibraryFolder: (path: string) => Promise<void>;
  
  // File system
  showInFolder: (filePath: string) => Promise<void>;
  
  // Metadata editing
  updateTrackMetadata: (trackId: string, metadata: TrackMetadataUpdate) => Promise<void>;
  bulkUpdateTrackMetadata: (trackIds: string[], updates: BulkTrackMetadataUpdate) => Promise<void>;
  
  // Window controls
  minimizeWindow: () => Promise<void>;
  maximizeWindow: () => Promise<void>;
  closeWindow: () => Promise<void>;
  
  // File opening
  openAudioFile: (filePath: string) => Promise<{ success: boolean; track: any; filePath: string }>;
  onOpenAudioFile: (callback: (filePath: string) => void) => void;
  
  // Lyrics
  fetchLyrics: (artist: string, title: string) => Promise<{ success: boolean; lyrics: string | null; error?: string }>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

// Re-export the API functions
export const electronAPI = window.electronAPI || {
  scanLibrary: () => Promise.reject(new Error('Electron API not available')),
  getTracks: () => Promise.resolve([]),
  getAlbums: () => Promise.resolve([]),
  getTracksByAlbum: () => Promise.resolve([]),
  getPlaylists: () => Promise.resolve([]),
  getPlaylistTracks: () => Promise.resolve([]),
  getTrackFilePath: () => Promise.resolve(null),
  getCollectionDashboard: () => Promise.resolve({
    summary: {
      track_count: 0,
      album_count: 0,
      artist_count: 0,
      total_duration_ms: 0,
      total_play_count: 0,
      listened_album_count: 0,
    },
    modules: [],
  }),
  getTrackListeningContext: () => Promise.resolve({
    track_play_count: 0,
    album_play_count: 0,
    artist_play_count: 0,
    last_played_at: null,
    related_albums: [],
  }),
  recordPlayEvent: () => Promise.resolve(),
  getAlbumCollectionState: () => Promise.resolve({
    album_id: '',
    note: '',
    is_favorite: false,
    play_count: 0,
    last_played_at: null,
    track_count: 0,
    total_duration_ms: 0,
  }),
  saveAlbumCollectionState: () => Promise.resolve(),
  getAppSettings: () => Promise.resolve({
    appearance: {
      mode: 'dark',
      accent_color: 'purple',
      custom_accent_color: '#6366f1',
      font_scale: 'default',
      shell_density: 'default',
      reduce_motion: 'system',
    },
    playback: {
      startup_volume: 100,
      remember_last_volume: true,
      last_volume: 100,
      default_repeat: 'off',
      default_shuffle: false,
      history_threshold: 'start',
      show_now_playing_bar_when_paused: true,
      now_playing_default_view: 'visualizer',
      now_playing_memory_open: false,
    },
    library: {
      scan_on_startup: false,
      cleanup_missing_tracks: true,
      default_group_by: 'album',
      default_sort_by: 'artist',
      remember_library_view: true,
    },
    collection: {
      record_listening_history: true,
    },
    window: {
      launch_view: 'collection',
      restore_last_view: true,
      last_view: 'collection',
      start_maximized: false,
      compact_title_bar: false,
    },
    advanced: {
      lyrics_enabled: true,
      performance_mode: 'auto',
    },
  }),
  updateAppSettings: () => Promise.reject(new Error('Electron API not available')),
  resetAppSettings: () => Promise.reject(new Error('Electron API not available')),
  clearArtworkCache: () => Promise.resolve(),
  clearListeningHistory: () => Promise.resolve(),
  createPlaylist: () => Promise.reject(new Error('Electron API not available')),
  renamePlaylist: () => Promise.reject(new Error('Electron API not available')),
  updatePlaylistDescription: () => Promise.reject(new Error('Electron API not available')),
  deletePlaylist: () => Promise.reject(new Error('Electron API not available')),
  addTracksToPlaylist: () => Promise.reject(new Error('Electron API not available')),
  removeTrackFromPlaylist: () => Promise.reject(new Error('Electron API not available')),
  reorderPlaylistTracks: () => Promise.reject(new Error('Electron API not available')),
  onScanProgress: () => () => {},
  getArtwork: () => Promise.resolve(null),
  openFolderDialog: () => Promise.resolve(null),
  getLibraryFolders: () => Promise.resolve([]),
  setLibraryFolders: () => Promise.resolve(),
  addLibraryFolder: () => Promise.resolve(),
  removeLibraryFolder: () => Promise.resolve(),
  showInFolder: () => Promise.resolve(),
  updateTrackMetadata: () => Promise.resolve(),
  bulkUpdateTrackMetadata: () => Promise.resolve(),
  minimizeWindow: () => Promise.resolve(),
  maximizeWindow: () => Promise.resolve(),
  closeWindow: () => Promise.resolve(),
  openAudioFile: () => Promise.resolve({ success: false, track: null, filePath: '' }),
  onOpenAudioFile: () => {},
  fetchLyrics: () => Promise.resolve({ success: false, lyrics: null }),
};
