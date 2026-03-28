import { app, BrowserWindow, ipcMain, dialog, protocol, shell } from 'electron';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { readFile } from 'fs/promises';
import { existsSync } from 'fs';
import https from 'https';
import Database from './database.js';
import Scanner from './scanner.js';
import MetadataEditor from './metadataEditor.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let mainWindow: BrowserWindow | null = null;
let db: Database;
let scanner: Scanner;
let metadataEditor: MetadataEditor;

function createWindow() {
  const appSettings = db.getAppSettings();
  const preloadPath = join(__dirname, 'preload.js');
  const iconPath = join(__dirname, '../public/icon.png');
  console.log('Preload path:', preloadPath);
  console.log('Icon path:', iconPath);
  
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#0f172a',
    icon: existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  if (appSettings.window.start_maximized) {
    mainWindow.maximize();
  }

  mainWindow.webContents.on('did-finish-load', () => {
    console.log('Page finished loading');
    mainWindow?.webContents.executeJavaScript('console.log("electronAPI available:", typeof window.electronAPI !== "undefined")');
  });

  if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
    mainWindow.loadURL('http://localhost:1420');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('Failed to load:', errorCode, errorDescription);
  });

  mainWindow.webContents.on('console-message', (event, level, message) => {
    console.log(`[Renderer ${level}]:`, message);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Register custom protocol for serving audio files
function registerAudioProtocol() {
  protocol.registerFileProtocol('musicplayer', (request, callback) => {
    try {
      // Parse the URL - the path is after musicplayer://
      const url = request.url;
      // Remove protocol prefix: musicplayer://
      const pathPart = url.replace('musicplayer://', '');
      
      // Decode the path segments
      const filePath = pathPart.split('/').map(segment => decodeURIComponent(segment)).join('/');
      
      console.log('[Protocol] Serving file:', filePath);
      
      // Security check: ensure the file exists
      if (!existsSync(filePath)) {
        console.error('[Protocol] File not found:', filePath);
        callback({ error: -6 }); // FILE_NOT_FOUND
        return;
      }
      
      callback({ path: filePath });
    } catch (error) {
      console.error('[Protocol] Error:', error);
      callback({ error: -2 }); // FAILED
    }
  });
}

// Handle file open events (macOS)
app.on('open-file', (event, filePath) => {
  event.preventDefault();
  console.log('[File Open] File opened via macOS:', filePath);
  
  if (mainWindow) {
    // App is already running, send file to renderer
    mainWindow.webContents.send('open-audio-file', filePath);
  } else {
    // App is starting, store the file path to open after window is ready
    pendingFileToOpen = filePath;
  }
});

// Store file path if app is starting
let pendingFileToOpen: string | null = null;

app.whenReady().then(() => {
  // Register the custom protocol handler
  registerAudioProtocol();
  
  db = new Database();
  scanner = new Scanner(db);
  metadataEditor = new MetadataEditor(db);

  // Clean up orphaned albums on app start
  try {
    console.log('[Startup] Cleaning up orphaned albums...');
    db.rebuildAlbumsFromTracks();
    db.cleanupOrphanedAlbums();
    console.log('[Startup] Album cleanup completed');
  } catch (error) {
    console.error('[Startup] Error during album cleanup:', error);
  }

  createWindow();

  // Handle file opened via command line (Windows/Linux)
  // On macOS, this is handled by 'open-file' event
  if (process.platform !== 'darwin') {
    const filePath = process.argv.find(arg => {
      // Check if argument is a file path (not a flag)
      return arg && !arg.startsWith('--') && !arg.startsWith('-') && arg.includes('.');
    });
    
    if (filePath && existsSync(filePath)) {
      console.log('[File Open] File opened via command line:', filePath);
      // Wait for window to be ready
      mainWindow?.webContents.once('did-finish-load', () => {
        setTimeout(() => {
          mainWindow?.webContents.send('open-audio-file', filePath);
        }, 500);
      });
    }
  }

  // Handle pending file from macOS open-file event
  if (pendingFileToOpen) {
    mainWindow?.webContents.once('did-finish-load', () => {
      setTimeout(() => {
        mainWindow?.webContents.send('open-audio-file', pendingFileToOpen);
        pendingFileToOpen = null;
      }, 500);
    });
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers
ipcMain.handle('scan-library', async (_, paths: string[]) => {
  return await scanner.scanLibrary(paths, (progress) => {
    mainWindow?.webContents.send('scan-progress', progress);
  });
});

ipcMain.handle('get-artwork', async (_, hash: string) => {
  return await db.getArtwork(hash);
});

ipcMain.handle('get-track-file-path', async (_, trackId: string) => {
  const track = db.getTrackById(trackId);
  return track ? track.file_path : null;
});

ipcMain.handle('get-tracks', () => {
  return db.getTracks();
});

ipcMain.handle('get-albums', () => {
  return db.getAlbums();
});

ipcMain.handle('get-tracks-by-album', (_, albumId: string) => {
  return db.getTracksByAlbum(albumId);
});

ipcMain.handle('get-playlists', () => {
  return db.getPlaylists();
});

ipcMain.handle('get-playlist-tracks', (_, playlistId: string) => {
  return db.getPlaylistTracks(playlistId);
});

ipcMain.handle('get-collection-dashboard', () => {
  return db.getCollectionDashboard();
});

ipcMain.handle('get-track-listening-context', (_, trackId: string) => {
  return db.getTrackListeningContext(trackId);
});

ipcMain.handle('record-play-event', (_, trackId: string) => {
  db.recordPlayEvent(trackId);
});

ipcMain.handle('get-album-collection-state', (_, albumId: string) => {
  return db.getAlbumCollectionState(albumId);
});

ipcMain.handle('save-album-collection-state', (_, albumId: string, note: string, isFavorite: boolean) => {
  db.saveAlbumCollectionState(albumId, note, isFavorite);
});

ipcMain.handle('get-app-settings', () => {
  return db.getAppSettings();
});

ipcMain.handle('update-app-settings', (_, patch) => {
  return db.updateAppSettings(patch);
});

ipcMain.handle('reset-app-settings', () => {
  return db.resetAppSettings();
});

ipcMain.handle('clear-artwork-cache', () => {
  db.clearArtworkCache();
});

ipcMain.handle('clear-listening-history', () => {
  db.clearListeningHistory();
});

ipcMain.handle('create-playlist', (_, name: string, description?: string) => {
  return db.createPlaylist(name, description);
});

ipcMain.handle('rename-playlist', (_, playlistId: string, name: string) => {
  db.renamePlaylist(playlistId, name);
});

ipcMain.handle('update-playlist-description', (_, playlistId: string, description: string) => {
  db.updatePlaylistDescription(playlistId, description);
});

ipcMain.handle('delete-playlist', (_, playlistId: string) => {
  db.deletePlaylist(playlistId);
});

ipcMain.handle('add-tracks-to-playlist', (_, playlistId: string, trackIds: string[]) => {
  return db.addTracksToPlaylist(playlistId, trackIds);
});

ipcMain.handle('remove-track-from-playlist', (_, playlistId: string, trackId: string) => {
  db.removeTrackFromPlaylist(playlistId, trackId);
});

ipcMain.handle('reorder-playlist-tracks', (_, playlistId: string, trackIds: string[]) => {
  db.reorderPlaylistTracks(playlistId, trackIds);
});

ipcMain.handle('open-folder-dialog', async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ['openDirectory'],
  });
  return result.canceled ? null : result.filePaths[0];
});

// Library folders
ipcMain.handle('get-library-folders', () => {
  return db.getLibraryFolders();
});

ipcMain.handle('set-library-folders', (_, paths: string[]) => {
  db.setLibraryFolders(paths);
});

ipcMain.handle('add-library-folder', (_, path: string) => {
  db.addLibraryFolder(path);
});

ipcMain.handle('remove-library-folder', (_, path: string) => {
  db.removeLibraryFolder(path);
});

// File system
ipcMain.handle('show-in-folder', async (_, filePath: string) => {
  try {
    await shell.showItemInFolder(filePath);
  } catch (error) {
    console.error('Failed to show file in folder:', error);
    throw error;
  }
});

// Metadata editing
ipcMain.handle('update-track-metadata', async (_, trackId: string, metadata: { title: string; artist: string; album: string; album_artist: string; track_number: number | null }) => {
  try {
    await metadataEditor.updateTrackMetadata(trackId, metadata);
  } catch (error) {
    console.error('Failed to update track metadata:', error);
    throw error;
  }
});

ipcMain.handle('bulk-update-track-metadata', async (_, trackIds: string[], updates: { artist?: string; album?: string; album_artist?: string; renumber_from?: number | null }) => {
  try {
    await metadataEditor.bulkUpdateTrackMetadata(trackIds, updates);
  } catch (error) {
    console.error('Failed to bulk update track metadata:', error);
    throw error;
  }
});

// Open and play audio file
ipcMain.handle('open-audio-file', async (_, filePath: string) => {
  try {
    console.log('[IPC] open-audio-file requested for:', filePath);
    
    // Check if file exists
    if (!existsSync(filePath)) {
      throw new Error('File not found');
    }

    // Check if track is already in database
    let track = db.getTracks().find(t => t.file_path === filePath);
    
    if (!track) {
      // File is not in database, scan it
      console.log('[IPC] File not in database, scanning...');
      const scannedTracks = await scanner.scanFiles([filePath]);
      if (scannedTracks.length > 0) {
        track = scannedTracks[0];
      } else {
        throw new Error('Failed to scan file');
      }
    }

    return {
      success: true,
      track: track,
      filePath: filePath
    };
  } catch (error) {
    console.error('[IPC] open-audio-file failed:', error);
    throw error;
  }
});

// Window controls
ipcMain.handle('window-minimize', () => {
  console.log('Minimize requested');
  if (mainWindow) {
    mainWindow.minimize();
  }
});

ipcMain.handle('window-maximize', () => {
  console.log('Maximize/toggle requested');
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.handle('window-close', () => {
  console.log('Close requested');
  if (mainWindow) {
    mainWindow.close();
  }
});

// Fetch lyrics from API (bypasses CORS)
ipcMain.handle('fetch-lyrics', async (_, artist: string, title: string) => {
  return new Promise((resolve) => {
    try {
      console.log('[IPC] Fetching lyrics for:', artist, '-', title);
      const path = `/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`;
      
      const options = {
        hostname: 'api.lyrics.ovh',
        path: path,
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        },
      };
      
      const req = https.request(options, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
          data += chunk;
        });
        
        res.on('end', () => {
          try {
            if (res.statusCode === 200) {
              const jsonData = JSON.parse(data);
              if (jsonData.lyrics && typeof jsonData.lyrics === 'string') {
                resolve({
                  success: true,
                  lyrics: jsonData.lyrics,
                });
                return;
              }
            }
            
            resolve({
              success: false,
              lyrics: null,
            });
          } catch (parseError) {
            console.error('[IPC] Failed to parse lyrics response:', parseError);
            resolve({
              success: false,
              lyrics: null,
              error: 'Failed to parse response',
            });
          }
        });
      });
      
      req.on('error', (error) => {
        console.error('[IPC] Failed to fetch lyrics:', error);
        resolve({
          success: false,
          lyrics: null,
          error: error.message,
        });
      });
      
      req.setTimeout(10000, () => {
        req.destroy();
        resolve({
          success: false,
          lyrics: null,
          error: 'Request timeout',
        });
      });
      
      req.end();
    } catch (error) {
      console.error('[IPC] Failed to fetch lyrics:', error);
      resolve({
        success: false,
        lyrics: null,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });
});
