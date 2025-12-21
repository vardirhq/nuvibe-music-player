import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // Library
  scanLibrary: (paths: string[]) => ipcRenderer.invoke('scan-library', paths),
  getTracks: () => ipcRenderer.invoke('get-tracks'),
  getAlbums: () => ipcRenderer.invoke('get-albums'),
  getTracksByAlbum: (albumId: string) => ipcRenderer.invoke('get-tracks-by-album', albumId),
  getPlaylists: () => ipcRenderer.invoke('get-playlists'),
  getTrackFilePath: (trackId: string) => ipcRenderer.invoke('get-track-file-path', trackId),
  
  // Playback
  playTrack: (trackId: string) => ipcRenderer.invoke('play-track', trackId),
  pausePlayback: () => ipcRenderer.invoke('pause-playback'),
  resumePlayback: () => ipcRenderer.invoke('resume-playback'),
  stopPlayback: () => ipcRenderer.invoke('stop-playback'),
  seek: (ms: number) => ipcRenderer.invoke('seek', ms),
  setVolume: (value: number) => ipcRenderer.invoke('set-volume', value),
  getNowPlaying: () => ipcRenderer.invoke('get-now-playing'),
  
  // Artwork
  getArtwork: (hash: string) => ipcRenderer.invoke('get-artwork', hash),
  
  // Dialog
  openFolderDialog: () => ipcRenderer.invoke('open-folder-dialog'),
  
  // Library folders
  getLibraryFolders: () => ipcRenderer.invoke('get-library-folders'),
  setLibraryFolders: (paths: string[]) => ipcRenderer.invoke('set-library-folders', paths),
  addLibraryFolder: (path: string) => ipcRenderer.invoke('add-library-folder', path),
  removeLibraryFolder: (path: string) => ipcRenderer.invoke('remove-library-folder', path),
  
  // File system
  showInFolder: (filePath: string) => ipcRenderer.invoke('show-in-folder', filePath),
  
  // Metadata editing
  updateTrackMetadata: (trackId: string, metadata: { title: string; artist: string; album: string; track_number: number | null }) => ipcRenderer.invoke('update-track-metadata', trackId, metadata),
  bulkUpdateTrackMetadata: (trackIds: string[], updates: { artist?: string; album?: string }) => ipcRenderer.invoke('bulk-update-track-metadata', trackIds, updates),
  
  // Window controls
  minimizeWindow: () => ipcRenderer.invoke('window-minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window-maximize'),
  closeWindow: () => ipcRenderer.invoke('window-close'),
  
  // File opening
  openAudioFile: (filePath: string) => ipcRenderer.invoke('open-audio-file', filePath),
  onOpenAudioFile: (callback: (filePath: string) => void) => {
    ipcRenderer.on('open-audio-file', (_, filePath) => callback(filePath));
  },
  
  // Lyrics
  fetchLyrics: (artist: string, title: string) => ipcRenderer.invoke('fetch-lyrics', artist, title),
});


