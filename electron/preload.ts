import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // Library
  scanLibrary: (paths: string[]) => ipcRenderer.invoke('scan-library', paths),
  getTracks: () => ipcRenderer.invoke('get-tracks'),
  getAlbums: () => ipcRenderer.invoke('get-albums'),
  getTracksByAlbum: (albumId: string) => ipcRenderer.invoke('get-tracks-by-album', albumId),
  getPlaylists: () => ipcRenderer.invoke('get-playlists'),
  getPlaylistTracks: (playlistId: string) => ipcRenderer.invoke('get-playlist-tracks', playlistId),
  getTrackFilePath: (trackId: string) => ipcRenderer.invoke('get-track-file-path', trackId),
  getCollectionDashboard: () => ipcRenderer.invoke('get-collection-dashboard'),
  getTrackListeningContext: (trackId: string) => ipcRenderer.invoke('get-track-listening-context', trackId),
  recordPlayEvent: (trackId: string) => ipcRenderer.invoke('record-play-event', trackId),
  getAlbumCollectionState: (albumId: string) => ipcRenderer.invoke('get-album-collection-state', albumId),
  saveAlbumCollectionState: (albumId: string, note: string, isFavorite: boolean) => ipcRenderer.invoke('save-album-collection-state', albumId, note, isFavorite),
  getAppSettings: () => ipcRenderer.invoke('get-app-settings'),
  updateAppSettings: (patch: unknown) => ipcRenderer.invoke('update-app-settings', patch),
  resetAppSettings: () => ipcRenderer.invoke('reset-app-settings'),
  clearArtworkCache: () => ipcRenderer.invoke('clear-artwork-cache'),
  clearListeningHistory: () => ipcRenderer.invoke('clear-listening-history'),
  createPlaylist: (name: string, description?: string) => ipcRenderer.invoke('create-playlist', name, description),
  renamePlaylist: (playlistId: string, name: string) => ipcRenderer.invoke('rename-playlist', playlistId, name),
  updatePlaylistDescription: (playlistId: string, description: string) => ipcRenderer.invoke('update-playlist-description', playlistId, description),
  deletePlaylist: (playlistId: string) => ipcRenderer.invoke('delete-playlist', playlistId),
  addTracksToPlaylist: (playlistId: string, trackIds: string[]) => ipcRenderer.invoke('add-tracks-to-playlist', playlistId, trackIds),
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => ipcRenderer.invoke('remove-track-from-playlist', playlistId, trackId),
  reorderPlaylistTracks: (playlistId: string, trackIds: string[]) => ipcRenderer.invoke('reorder-playlist-tracks', playlistId, trackIds),
  onScanProgress: (callback: (progress: unknown) => void) => {
    const listener = (_: unknown, progress: unknown) => callback(progress);
    ipcRenderer.on('scan-progress', listener);
    return () => {
      ipcRenderer.removeListener('scan-progress', listener);
    };
  },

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
  updateTrackMetadata: (trackId: string, metadata: { title: string; artist: string; album: string; album_artist: string; track_number: number | null }) => ipcRenderer.invoke('update-track-metadata', trackId, metadata),
  bulkUpdateTrackMetadata: (trackIds: string[], updates: { artist?: string; album?: string; album_artist?: string; renumber_from?: number | null }) => ipcRenderer.invoke('bulk-update-track-metadata', trackIds, updates),
  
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
