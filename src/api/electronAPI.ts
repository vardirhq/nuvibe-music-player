// Type definitions for Electron API exposed via preload
export interface ElectronAPI {
  // Library
  scanLibrary: (paths: string[]) => Promise<void>;
  getTracks: () => Promise<any[]>;
  getAlbums: () => Promise<any[]>;
  getTracksByAlbum: (albumId: string) => Promise<any[]>;
  getPlaylists: () => Promise<any[]>;
  getTrackFilePath: (trackId: string) => Promise<string | null>;
  
  // Playback
  playTrack: (trackId: string) => Promise<void>;
  pausePlayback: () => Promise<void>;
  resumePlayback: () => Promise<void>;
  stopPlayback: () => Promise<void>;
  seek: (ms: number) => Promise<void>;
  setVolume: (value: number) => Promise<void>;
  getNowPlaying: () => Promise<any>;
  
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
  updateTrackMetadata: (trackId: string, metadata: { title: string; artist: string; album: string; track_number: number | null }) => Promise<void>;
  bulkUpdateTrackMetadata: (trackIds: string[], updates: { artist?: string; album?: string }) => Promise<void>;
  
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
  getTrackFilePath: () => Promise.resolve(null),
  playTrack: () => Promise.reject(new Error('Electron API not available')),
  pausePlayback: () => Promise.resolve(),
  resumePlayback: () => Promise.resolve(),
  stopPlayback: () => Promise.resolve(),
  seek: () => Promise.resolve(),
  setVolume: () => Promise.resolve(),
  getNowPlaying: () => Promise.resolve({ track: null, state: 'stopped', current_time: 0, duration: 0 }),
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


