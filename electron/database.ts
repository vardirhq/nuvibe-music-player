import Database from 'better-sqlite3';
import { dirname, join } from 'path';
import { app } from 'electron';
import { existsSync, mkdirSync } from 'fs';
import { createHash, randomUUID } from 'crypto';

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

interface PlayEvent {
  id: string;
  track_id: string;
  started_at: number;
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

export interface CollectionActivityEntry {
  track_id: string;
  title: string;
  artist: string;
  album: string;
  album_id: string;
  artwork_hash: string | null;
  started_at: number;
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

const DEFAULT_APP_SETTINGS: AppSettings = {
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
};

class DatabaseManager {
  private db: Database.Database;

  constructor() {
    const userDataPath = app.getPath('userData');
    if (!existsSync(userDataPath)) {
      mkdirSync(userDataPath, { recursive: true });
    }
    const dbPath = join(userDataPath, 'musicplayer.db');
    this.db = new Database(dbPath);
    this.initSchema();
  }

  private initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tracks (
        id TEXT PRIMARY KEY,
        file_path TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        artist TEXT NOT NULL,
        album TEXT NOT NULL,
        album_artist TEXT,
        track_number INTEGER,
        duration_ms INTEGER NOT NULL,
        artwork_hash TEXT
      );

      CREATE TABLE IF NOT EXISTS albums (
        id TEXT PRIMARY KEY,
        album TEXT NOT NULL,
        artist TEXT NOT NULL,
        album_artist TEXT,
        artwork_hash TEXT
      );

      CREATE TABLE IF NOT EXISTS playlists (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS playlist_tracks (
        playlist_id TEXT NOT NULL,
        track_id TEXT NOT NULL,
        position INTEGER NOT NULL,
        FOREIGN KEY (playlist_id) REFERENCES playlists(id),
        FOREIGN KEY (track_id) REFERENCES tracks(id)
      );

      CREATE TABLE IF NOT EXISTS artwork_cache (
        hash TEXT PRIMARY KEY,
        data_base64 TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS library_folders (
        path TEXT PRIMARY KEY,
        added_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS play_events (
        id TEXT PRIMARY KEY,
        track_id TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        FOREIGN KEY (track_id) REFERENCES tracks(id)
      );

      CREATE TABLE IF NOT EXISTS album_preferences (
        album_id TEXT PRIMARY KEY,
        note TEXT NOT NULL DEFAULT '',
        is_favorite INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        settings_json TEXT NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_playlist_track_unique
      ON playlist_tracks (playlist_id, track_id);

      CREATE INDEX IF NOT EXISTS idx_play_events_track_started
      ON play_events (track_id, started_at DESC);
    `);

    this.ensureColumn('tracks', 'album_artist', 'TEXT');
    this.ensureColumn('albums', 'album_artist', 'TEXT');
    this.ensureColumn('playlists', 'description', "TEXT NOT NULL DEFAULT ''");
    this.db.exec(`
      UPDATE tracks
      SET album_artist = COALESCE(NULLIF(album_artist, ''), artist);

      UPDATE albums
      SET album_artist = COALESCE(NULLIF(album_artist, ''), artist);
    `);
    this.ensureAppSettingsRow();
    this.rebuildAlbumsFromTracks();
  }

  insertTrack(track: TrackMetadata) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO tracks (id, file_path, title, artist, album, album_artist, track_number, duration_ms, artwork_hash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      track.id,
      track.file_path,
      track.title,
      track.artist,
      track.album,
      track.album_artist,
      track.track_number,
      track.duration_ms,
      track.artwork_hash
    );
  }

  insertAlbum(album: AlbumMetadata) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO albums (id, album, artist, album_artist, artwork_hash)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(album.id, album.album, album.artist, album.album_artist, album.artwork_hash);
  }

  deleteAlbum(albumId: string): void {
    const stmt = this.db.prepare('DELETE FROM albums WHERE id = ?');
    stmt.run(albumId);
  }

  getTracksByAlbum(albumId: string): TrackMetadata[] {
    return this.getTracks()
      .filter((track) => this.getAlbumIdForTrack(track) === albumId)
      .sort((a, b) => {
        const aTrack = a.track_number ?? Number.MAX_SAFE_INTEGER;
        const bTrack = b.track_number ?? Number.MAX_SAFE_INTEGER;
        return aTrack - bTrack || a.title.localeCompare(b.title);
      });
  }

  getAppSettings(): AppSettings {
    const row = this.db.prepare('SELECT settings_json FROM app_settings WHERE id = 1').get() as { settings_json: string } | undefined;

    if (!row) {
      return structuredClone(DEFAULT_APP_SETTINGS);
    }

    try {
      const parsed = JSON.parse(row.settings_json) as Partial<AppSettings>;
      return this.mergeSettings(DEFAULT_APP_SETTINGS, parsed);
    } catch (error) {
      console.error('Failed to parse app settings:', error);
      return structuredClone(DEFAULT_APP_SETTINGS);
    }
  }

  updateAppSettings(patch: Partial<AppSettings>): AppSettings {
    const next = this.mergeSettings(this.getAppSettings(), patch);
    this.saveAppSettings(next);
    return next;
  }

  resetAppSettings(): AppSettings {
    const next = structuredClone(DEFAULT_APP_SETTINGS);
    this.saveAppSettings(next);
    return next;
  }

  clearArtworkCache(): void {
    this.db.prepare('DELETE FROM artwork_cache').run();
  }

  clearListeningHistory(): void {
    this.db.prepare('DELETE FROM play_events').run();
  }

  recordPlayEvent(trackId: string): void {
    const stmt = this.db.prepare(`
      INSERT INTO play_events (id, track_id, started_at)
      VALUES (?, ?, ?)
    `);
    stmt.run(randomUUID(), trackId, Date.now());
  }

  getCollectionDashboard(): CollectionDashboard {
    const tracks = this.getTracks();
    const albums = this.getAlbums();
    const playEvents = this.getPlayEvents();
    const aggregatedAlbums = this.buildAlbumInsightMap(tracks, albums, playEvents);

    return {
      summary: {
        track_count: tracks.length,
        album_count: aggregatedAlbums.length,
        artist_count: new Set(tracks.map((track) => track.album_artist || track.artist)).size,
        total_duration_ms: tracks.reduce((sum, track) => sum + track.duration_ms, 0),
        total_play_count: playEvents.length,
        listened_album_count: aggregatedAlbums.filter((album) => album.play_count > 0).length,
      },
      modules: this.buildCollectionModules(aggregatedAlbums),
      recent_activity: this.buildRecentActivity(tracks, playEvents),
    };
  }

  getTrackListeningContext(trackId: string): TrackListeningContext {
    const tracks = this.getTracks();
    const albums = this.getAlbums();
    const playEvents = this.getPlayEvents();
    const aggregatedAlbums = this.buildAlbumInsightMap(tracks, albums, playEvents);
    const track = tracks.find((candidate) => candidate.id === trackId);

    if (!track) {
      return {
        track_play_count: 0,
        album_play_count: 0,
        artist_play_count: 0,
        last_played_at: null,
        related_albums: [],
      };
    }

    const albumId = this.getAlbumIdForTrack(track);
    const album = aggregatedAlbums.find((candidate) => candidate.album_id === albumId);
    const trackEvents = playEvents.filter((event) => event.track_id === trackId);
    const artistAlbumIds = new Set(
      aggregatedAlbums
        .filter((candidate) => candidate.album_artist === (track.album_artist || track.artist))
        .map((candidate) => candidate.album_id)
    );
    const artistTrackIds = new Set(
      tracks
        .filter((candidate) => artistAlbumIds.has(this.getAlbumIdForTrack(candidate)))
        .map((candidate) => candidate.id)
    );
    const artistPlayCount = playEvents.filter((event) => artistTrackIds.has(event.track_id)).length;

    return {
      track_play_count: trackEvents.length,
      album_play_count: album?.play_count ?? 0,
      artist_play_count: artistPlayCount,
      last_played_at: trackEvents.length > 0 ? Math.max(...trackEvents.map((event) => event.started_at)) : null,
      related_albums: aggregatedAlbums
        .filter((candidate) =>
          candidate.album_artist === (track.album_artist || track.artist) &&
          candidate.album_id !== albumId
        )
        .sort((a, b) => b.play_count - a.play_count || a.album.localeCompare(b.album))
        .slice(0, 3)
        .map((candidate) => ({
          ...candidate,
          reason: candidate.play_count > 0
            ? `${candidate.play_count} collector listens`
            : `${candidate.track_count} tracks in your collection`,
        })),
    };
  }

  getAlbumCollectionState(albumId: string): AlbumCollectionState {
    const preference = this.db.prepare(`
      SELECT album_id, note, is_favorite
      FROM album_preferences
      WHERE album_id = ?
    `).get(albumId) as { album_id: string; note: string; is_favorite: number } | undefined;

    const tracks = this.getTracksByAlbum(albumId);
    const playEvents = this.getPlayEvents();
    const albumTrackIds = new Set(tracks.map((track) => track.id));
    const albumPlayEvents = playEvents.filter((event) => albumTrackIds.has(event.track_id));

    return {
      album_id: albumId,
      note: preference?.note ?? '',
      is_favorite: Boolean(preference?.is_favorite ?? 0),
      play_count: albumPlayEvents.length,
      last_played_at: albumPlayEvents.length > 0 ? Math.max(...albumPlayEvents.map((event) => event.started_at)) : null,
      track_count: tracks.length,
      total_duration_ms: tracks.reduce((sum, track) => sum + track.duration_ms, 0),
    };
  }

  saveAlbumCollectionState(albumId: string, note: string, isFavorite: boolean): void {
    const stmt = this.db.prepare(`
      INSERT INTO album_preferences (album_id, note, is_favorite, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(album_id) DO UPDATE SET
        note = excluded.note,
        is_favorite = excluded.is_favorite,
        updated_at = excluded.updated_at
    `);
    stmt.run(albumId, note.trim(), isFavorite ? 1 : 0, Date.now());
  }

  cleanupOrphanedAlbums(): void {
    // Get all albums
    const albums = this.getAlbums();
    
    for (const album of albums) {
      const tracks = this.getTracksByAlbum(album.id);
      // If album has no tracks, delete it
      if (tracks.length === 0) {
        this.deleteAlbum(album.id);
        console.log(`Deleted orphaned album: ${album.album} by ${album.artist}`);
      }
    }
  }

  storeArtwork(hash: string, dataBase64: string) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO artwork_cache (hash, data_base64)
      VALUES (?, ?)
    `);
    stmt.run(hash, dataBase64);
  }

  getArtwork(hash: string): string | null {
    const stmt = this.db.prepare('SELECT data_base64 FROM artwork_cache WHERE hash = ?');
    const row = stmt.get(hash) as { data_base64: string } | undefined;
    return row?.data_base64 || null;
  }

  getTracks(): TrackMetadata[] {
    const stmt = this.db.prepare(`
      SELECT id, file_path, title, artist, album, COALESCE(NULLIF(album_artist, ''), artist) as album_artist, track_number, duration_ms, artwork_hash
      FROM tracks
      ORDER BY COALESCE(NULLIF(album_artist, ''), artist), album, track_number
    `);
    return stmt.all() as TrackMetadata[];
  }

  getAlbums(): AlbumMetadata[] {
    const stmt = this.db.prepare(`
      SELECT id, album, artist, COALESCE(NULLIF(album_artist, ''), artist) as album_artist, artwork_hash
      FROM albums
      ORDER BY COALESCE(NULLIF(album_artist, ''), artist), album
    `);
    return stmt.all() as AlbumMetadata[];
  }

  getPlaylists(): PlaylistMetadata[] {
    const stmt = this.db.prepare(`
      SELECT p.id, p.name, p.description, p.created_at, COUNT(pt.track_id) as track_count
      FROM playlists p
      LEFT JOIN playlist_tracks pt ON p.id = pt.playlist_id
      GROUP BY p.id, p.name, p.description, p.created_at
      ORDER BY p.created_at DESC
    `);
    return stmt.all() as PlaylistMetadata[];
  }

  createPlaylist(name: string, description = ''): PlaylistMetadata {
    const normalizedName = name.trim();
    if (!normalizedName) {
      throw new Error('Playlist name is required');
    }

    const playlist: PlaylistMetadata = {
      id: randomUUID(),
      name: normalizedName,
      description: description.trim(),
      created_at: Date.now(),
      track_count: 0,
    };

    const stmt = this.db.prepare(`
      INSERT INTO playlists (id, name, description, created_at)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(playlist.id, playlist.name, playlist.description, playlist.created_at);

    return playlist;
  }

  renamePlaylist(playlistId: string, name: string): void {
    const normalizedName = name.trim();
    if (!normalizedName) {
      throw new Error('Playlist name is required');
    }

    const stmt = this.db.prepare(`
      UPDATE playlists
      SET name = ?
      WHERE id = ?
    `);
    stmt.run(normalizedName, playlistId);
  }

  updatePlaylistDescription(playlistId: string, description: string): void {
    const stmt = this.db.prepare(`
      UPDATE playlists
      SET description = ?
      WHERE id = ?
    `);
    stmt.run(description.trim(), playlistId);
  }

  deletePlaylist(playlistId: string): void {
    const transaction = this.db.transaction((id: string) => {
      this.db.prepare('DELETE FROM playlist_tracks WHERE playlist_id = ?').run(id);
      this.db.prepare('DELETE FROM playlists WHERE id = ?').run(id);
    });
    transaction(playlistId);
  }

  getPlaylistTracks(playlistId: string): TrackMetadata[] {
    const stmt = this.db.prepare(`
      SELECT t.id, t.file_path, t.title, t.artist, t.album, COALESCE(NULLIF(t.album_artist, ''), t.artist) as album_artist, t.track_number, t.duration_ms, t.artwork_hash
      FROM playlist_tracks pt
      INNER JOIN tracks t ON t.id = pt.track_id
      WHERE pt.playlist_id = ?
      ORDER BY pt.position ASC
    `);
    return stmt.all(playlistId) as TrackMetadata[];
  }

  addTracksToPlaylist(playlistId: string, trackIds: string[]): AddTracksToPlaylistResult {
    const uniqueTrackIds = [...new Set(trackIds)];
    const existingStmt = this.db.prepare(`
      SELECT track_id
      FROM playlist_tracks
      WHERE playlist_id = ?
    `);
    const existingRows = existingStmt.all(playlistId) as { track_id: string }[];
    const existingIds = new Set(existingRows.map((row) => row.track_id));
    const maxPositionStmt = this.db.prepare(`
      SELECT COALESCE(MAX(position), -1) as max_position
      FROM playlist_tracks
      WHERE playlist_id = ?
    `);
    const insertStmt = this.db.prepare(`
      INSERT INTO playlist_tracks (playlist_id, track_id, position)
      VALUES (?, ?, ?)
    `);

    let added = 0;
    let skipped = 0;

    const transaction = this.db.transaction(() => {
      const row = maxPositionStmt.get(playlistId) as { max_position: number };
      let position = row.max_position + 1;

      for (const trackId of uniqueTrackIds) {
        if (existingIds.has(trackId) || !this.getTrackById(trackId)) {
          skipped += 1;
          continue;
        }

        insertStmt.run(playlistId, trackId, position);
        position += 1;
        added += 1;
      }
    });

    transaction();
    return { added, skipped };
  }

  removeTrackFromPlaylist(playlistId: string, trackId: string): void {
    const transaction = this.db.transaction(() => {
      this.db.prepare(`
        DELETE FROM playlist_tracks
        WHERE playlist_id = ? AND track_id = ?
      `).run(playlistId, trackId);
      this.normalizePlaylistPositions(playlistId);
    });
    transaction();
  }

  reorderPlaylistTracks(playlistId: string, trackIds: string[]): void {
    const updateStmt = this.db.prepare(`
      UPDATE playlist_tracks
      SET position = ?
      WHERE playlist_id = ? AND track_id = ?
    `);

    const transaction = this.db.transaction(() => {
      trackIds.forEach((trackId, index) => {
        updateStmt.run(index, playlistId, trackId);
      });
      this.normalizePlaylistPositions(playlistId);
    });

    transaction();
  }

  getTrackById(id: string): TrackMetadata | null {
    const stmt = this.db.prepare(`
      SELECT id, file_path, title, artist, album, COALESCE(NULLIF(album_artist, ''), artist) as album_artist, track_number, duration_ms, artwork_hash
      FROM tracks
      WHERE id = ?
    `);
    return (stmt.get(id) as TrackMetadata) || null;
  }

  getTrackByFilePath(filePath: string): TrackMetadata | null {
    const stmt = this.db.prepare(`
      SELECT id, file_path, title, artist, album, COALESCE(NULLIF(album_artist, ''), artist) as album_artist, track_number, duration_ms, artwork_hash
      FROM tracks
      WHERE file_path = ?
    `);
    return (stmt.get(filePath) as TrackMetadata) || null;
  }

  deleteTrackByFilePath(filePath: string): void {
    const track = this.getTrackByFilePath(filePath);
    if (!track) {
      return;
    }

    const transaction = this.db.transaction(() => {
      this.db.prepare('DELETE FROM playlist_tracks WHERE track_id = ?').run(track.id);
      this.db.prepare('DELETE FROM tracks WHERE id = ?').run(track.id);
    });

    transaction();
  }

  // Library folders management
  getLibraryFolders(): string[] {
    const stmt = this.db.prepare('SELECT path FROM library_folders ORDER BY added_at');
    const rows = stmt.all() as { path: string }[];
    return rows.map(row => row.path);
  }

  addLibraryFolder(path: string): void {
    const stmt = this.db.prepare('INSERT OR IGNORE INTO library_folders (path, added_at) VALUES (?, ?)');
    stmt.run(path, Date.now());
  }

  removeLibraryFolder(path: string): void {
    const stmt = this.db.prepare('DELETE FROM library_folders WHERE path = ?');
    stmt.run(path);
  }

  setLibraryFolders(paths: string[]): void {
    const deleteStmt = this.db.prepare('DELETE FROM library_folders');
    deleteStmt.run();
    
    const insertStmt = this.db.prepare('INSERT INTO library_folders (path, added_at) VALUES (?, ?)');
    const insertMany = this.db.transaction((paths: string[]) => {
      for (const path of paths) {
        insertStmt.run(path, Date.now());
      }
    });
    insertMany(paths);
  }

  updateTrackMetadata(trackId: string, metadata: Partial<TrackMetadata>): void {
    const track = this.getTrackById(trackId);
    if (!track) {
      throw new Error('Track not found');
    }

    const updatedTrack: TrackMetadata = {
      ...track,
      ...metadata,
    };

    this.insertTrack(updatedTrack);
  }

  rebuildAlbumsFromTracks(): void {
    const tracks = this.getTracks();
    const albumGroups = new Map<string, TrackMetadata[]>();

    for (const track of tracks) {
      const albumId = this.getAlbumIdForTrack(track);
      const existing = albumGroups.get(albumId) ?? [];
      existing.push(track);
      albumGroups.set(albumId, existing);
    }

    const transaction = this.db.transaction(() => {
      this.db.prepare('DELETE FROM albums').run();
      const insertStmt = this.db.prepare(`
        INSERT INTO albums (id, album, artist, album_artist, artwork_hash)
        VALUES (?, ?, ?, ?, ?)
      `);

      for (const [id, groupedTracks] of albumGroups.entries()) {
        const representativeTrack = this.getRepresentativeAlbumTrack(groupedTracks);
        const albumArtist = representativeTrack.album_artist || representativeTrack.artist;

        insertStmt.run(
          id,
          representativeTrack.album,
          representativeTrack.artist,
          albumArtist,
          representativeTrack.artwork_hash
        );
      }
    });

    transaction();
  }

  private normalizePlaylistPositions(playlistId: string): void {
    const rows = this.db.prepare(`
      SELECT track_id
      FROM playlist_tracks
      WHERE playlist_id = ?
      ORDER BY position ASC
    `).all(playlistId) as { track_id: string }[];

    const updateStmt = this.db.prepare(`
      UPDATE playlist_tracks
      SET position = ?
      WHERE playlist_id = ? AND track_id = ?
    `);

    rows.forEach((row, index) => {
      updateStmt.run(index, playlistId, row.track_id);
    });
  }

  private ensureColumn(table: string, column: string, definition: string): void {
    const columns = this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!columns.some((entry) => entry.name === column)) {
      this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }

  private ensureAppSettingsRow(): void {
    const row = this.db.prepare('SELECT id FROM app_settings WHERE id = 1').get() as { id: number } | undefined;
    if (!row) {
      this.saveAppSettings(DEFAULT_APP_SETTINGS);
      return;
    }

    this.saveAppSettings(this.getAppSettings());
  }

  private saveAppSettings(settings: AppSettings): void {
    const stmt = this.db.prepare(`
      INSERT INTO app_settings (id, settings_json)
      VALUES (1, ?)
      ON CONFLICT(id) DO UPDATE SET settings_json = excluded.settings_json
    `);
    stmt.run(JSON.stringify(settings));
  }

  private mergeSettings(base: AppSettings, patch: Partial<AppSettings>): AppSettings {
    return {
      appearance: {
        ...base.appearance,
        ...patch.appearance,
      },
      playback: {
        ...base.playback,
        ...patch.playback,
      },
      library: {
        ...base.library,
        ...patch.library,
      },
      collection: {
        ...base.collection,
        ...patch.collection,
      },
      window: {
        ...base.window,
        ...patch.window,
      },
      advanced: {
        ...base.advanced,
        ...patch.advanced,
      },
    };
  }

  private generateAlbumId(albumArtist: string, album: string): string {
    return createHash('sha256')
      .update(`${albumArtist}\0${album}`)
      .digest('hex');
  }

  private getAlbumIdForTrack(track: TrackMetadata): string {
    const artworkKey = track.artwork_hash?.trim();
    const discriminator = artworkKey || dirname(track.file_path).toLowerCase();

    return createHash('sha256')
      .update(`${track.album.toLowerCase()}\0${discriminator}`)
      .digest('hex');
  }

  private getRepresentativeAlbumTrack(tracks: TrackMetadata[]): TrackMetadata {
    return [...tracks].sort((a, b) => {
      const aTrack = a.track_number ?? Number.MAX_SAFE_INTEGER;
      const bTrack = b.track_number ?? Number.MAX_SAFE_INTEGER;
      return (
        aTrack - bTrack ||
        a.title.localeCompare(b.title) ||
        a.artist.localeCompare(b.artist)
      );
    })[0];
  }

  private getPlayEvents(): PlayEvent[] {
    const stmt = this.db.prepare(`
      SELECT id, track_id, started_at
      FROM play_events
      ORDER BY started_at DESC
    `);
    return stmt.all() as PlayEvent[];
  }

  private buildAlbumInsightMap(
    tracks: TrackMetadata[],
    albums: AlbumMetadata[],
    playEvents: PlayEvent[]
  ): CollectionAlbumInsight[] {
    const eventCountByTrackId = new Map<string, number>();
    const lastPlayedByTrackId = new Map<string, number>();

    for (const event of playEvents) {
      eventCountByTrackId.set(event.track_id, (eventCountByTrackId.get(event.track_id) ?? 0) + 1);
      const currentLastPlayed = lastPlayedByTrackId.get(event.track_id) ?? 0;
      if (event.started_at > currentLastPlayed) {
        lastPlayedByTrackId.set(event.track_id, event.started_at);
      }
    }

    const tracksByAlbumId = new Map<string, TrackMetadata[]>();
    for (const track of tracks) {
      const albumId = this.getAlbumIdForTrack(track);
      const existing = tracksByAlbumId.get(albumId) ?? [];
      existing.push(track);
      tracksByAlbumId.set(albumId, existing);
    }

    return albums
      .map((album) => {
        const albumTracks = tracksByAlbumId.get(album.id) ?? [];
        const playCount = albumTracks.reduce(
          (sum, track) => sum + (eventCountByTrackId.get(track.id) ?? 0),
          0
        );
        const lastPlayedAt = albumTracks.reduce((latest, track) => {
          return Math.max(latest, lastPlayedByTrackId.get(track.id) ?? 0);
        }, 0);

        return {
          album_id: album.id,
          album: album.album,
          album_artist: album.album_artist,
          artwork_hash: album.artwork_hash,
          track_count: albumTracks.length,
          total_duration_ms: albumTracks.reduce((sum, track) => sum + track.duration_ms, 0),
          play_count: playCount,
          last_played_at: lastPlayedAt > 0 ? lastPlayedAt : null,
          reason: '',
        };
      })
      .filter((album) => album.track_count > 0);
  }

  private buildCollectionModules(albums: CollectionAlbumInsight[]): CollectionModule[] {
    const now = Date.now();
    const fourteenDaysAgo = now - (14 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);

    const recentlyPlayed = albums
      .filter((album) => album.last_played_at !== null)
      .sort((a, b) => (b.last_played_at ?? 0) - (a.last_played_at ?? 0))
      .slice(0, 6)
      .map((album) => ({
        ...album,
        reason: `Last played ${this.formatRelativeTime(album.last_played_at)}`,
      }));

    const forgottenFavorites = albums
      .filter((album) => album.play_count >= 2 && (album.last_played_at ?? 0) < fourteenDaysAgo)
      .sort((a, b) => b.play_count - a.play_count || (a.last_played_at ?? 0) - (b.last_played_at ?? 0))
      .slice(0, 6)
      .map((album) => ({
        ...album,
        reason: `${album.play_count} collector listens, but quiet lately`,
      }));

    const unplayedAlbums = albums
      .filter((album) => album.play_count === 0)
      .sort((a, b) => a.album.localeCompare(b.album))
      .slice(0, 6)
      .map((album) => ({
        ...album,
        reason: `${album.track_count} tracks waiting for a first spin`,
      }));

    const heavyRotation = albums
      .filter((album) => album.play_count > 0)
      .sort((a, b) => b.play_count - a.play_count || (b.last_played_at ?? 0) - (a.last_played_at ?? 0))
      .slice(0, 6)
      .map((album) => ({
        ...album,
        reason: `${album.play_count} collector listens`,
      }));

    const favoriteAlbums = albums
      .filter((album) => {
        const preference = this.db.prepare(`
          SELECT is_favorite
          FROM album_preferences
          WHERE album_id = ?
        `).get(album.album_id) as { is_favorite: number } | undefined;
        return Boolean(preference?.is_favorite);
      })
      .sort((a, b) => b.play_count - a.play_count || a.album.localeCompare(b.album))
      .slice(0, 6)
      .map((album) => ({
        ...album,
        reason: album.play_count > 0 ? `${album.play_count} collector listens and marked essential` : 'Marked essential in your room',
      }));

    const deepCuts = albums
      .filter((album) => album.play_count === 1 && (album.last_played_at ?? 0) < sevenDaysAgo)
      .sort((a, b) => (a.last_played_at ?? 0) - (b.last_played_at ?? 0))
      .slice(0, 6)
      .map((album) => ({
        ...album,
        reason: 'Touched once, then left waiting for a deeper revisit',
      }));

    return [
      {
        id: 'favorite-albums',
        title: 'Essentials Shelf',
        description: 'Albums you have explicitly marked as part of the heart of this collection.',
        empty_message: 'Mark albums as favorites and they will collect here as your personal essentials shelf.',
        items: favoriteAlbums,
      },
      {
        id: 'recently-played',
        title: 'Recently Revisited',
        description: 'The albums your room has been returning to lately.',
        empty_message: 'Start a few albums and this shelf will remember your recent listening.',
        items: recentlyPlayed,
      },
      {
        id: 'forgotten-favorites',
        title: 'Forgotten Favorites',
        description: 'Albums you clearly love, but have not visited in a while.',
        empty_message: 'Once your history deepens, forgotten favorites will surface here.',
        items: forgottenFavorites,
      },
      {
        id: 'deep-cuts',
        title: 'Deep Cuts Worth Another Night',
        description: 'Albums that got one listen and still feel unresolved.',
        empty_message: 'Once you sample more of the library, deep cuts will gather here.',
        items: deepCuts,
      },
      {
        id: 'heavy-rotation',
        title: 'Heavy Rotation',
        description: 'The strongest patterns in your local collection, measured only by your own listens.',
        empty_message: 'Play a few albums repeatedly and heavy rotation will take shape.',
        items: heavyRotation,
      },
      {
        id: 'unplayed-albums',
        title: 'Still Waiting',
        description: 'Albums in your collection that have not had their first full visit yet.',
        empty_message: 'Every album in your collection has already been started.',
        items: unplayedAlbums,
      },
    ];
  }

  private buildRecentActivity(
    tracks: TrackMetadata[],
    playEvents: PlayEvent[]
  ): CollectionActivityEntry[] {
    const trackMap = new Map(tracks.map((track) => [track.id, track]));
    const seenTrackIds = new Set<string>();
    const entries: CollectionActivityEntry[] = [];

    for (const event of playEvents) {
      if (seenTrackIds.has(event.track_id)) {
        continue;
      }

      const track = trackMap.get(event.track_id);
      if (!track) {
        continue;
      }

      seenTrackIds.add(event.track_id);
      entries.push({
        track_id: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album,
        album_id: this.getAlbumIdForTrack(track),
        artwork_hash: track.artwork_hash,
        started_at: event.started_at,
      });

      if (entries.length >= 8) {
        break;
      }
    }

    return entries;
  }

  private formatRelativeTime(timestamp: number | null): string {
    if (!timestamp) {
      return 'recently';
    }

    const diff = Date.now() - timestamp;
    const day = 24 * 60 * 60 * 1000;
    const hour = 60 * 60 * 1000;

    if (diff < hour) {
      return 'today';
    }
    if (diff < day) {
      return 'in the last day';
    }

    const days = Math.floor(diff / day);
    if (days === 1) {
      return '1 day ago';
    }
    if (days < 7) {
      return `${days} days ago`;
    }

    const weeks = Math.floor(days / 7);
    if (weeks === 1) {
      return '1 week ago';
    }
    if (weeks < 5) {
      return `${weeks} weeks ago`;
    }

    const months = Math.floor(days / 30);
    return months <= 1 ? '1 month ago' : `${months} months ago`;
  }
}

export default DatabaseManager;
