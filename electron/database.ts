import Database from 'better-sqlite3';
import { join } from 'path';
import { app } from 'electron';
import { existsSync, mkdirSync } from 'fs';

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

export interface AlbumMetadata {
  id: string;
  album: string;
  artist: string;
  artwork_hash: string | null;
}

export interface PlaylistMetadata {
  id: string;
  name: string;
  created_at: number;
  track_count: number;
}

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
        track_number INTEGER,
        duration_ms INTEGER NOT NULL,
        artwork_hash TEXT
      );

      CREATE TABLE IF NOT EXISTS albums (
        id TEXT PRIMARY KEY,
        album TEXT NOT NULL,
        artist TEXT NOT NULL,
        artwork_hash TEXT
      );

      CREATE TABLE IF NOT EXISTS playlists (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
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
    `);
  }

  insertTrack(track: TrackMetadata) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO tracks (id, file_path, title, artist, album, track_number, duration_ms, artwork_hash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      track.id,
      track.file_path,
      track.title,
      track.artist,
      track.album,
      track.track_number,
      track.duration_ms,
      track.artwork_hash
    );
  }

  insertAlbum(album: AlbumMetadata) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO albums (id, album, artist, artwork_hash)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(album.id, album.album, album.artist, album.artwork_hash);
  }

  deleteAlbum(albumId: string): void {
    const stmt = this.db.prepare('DELETE FROM albums WHERE id = ?');
    stmt.run(albumId);
  }

  getTracksByAlbum(albumId: string): TrackMetadata[] {
    // Album ID format is "artist_album"
    const [artist, ...albumParts] = albumId.split('_');
    const album = albumParts.join('_');
    
    const stmt = this.db.prepare(`
      SELECT id, file_path, title, artist, album, track_number, duration_ms, artwork_hash
      FROM tracks
      WHERE artist = ? AND album = ?
      ORDER BY track_number ASC, title ASC
    `);
    return stmt.all(artist, album) as TrackMetadata[];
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
      SELECT id, file_path, title, artist, album, track_number, duration_ms, artwork_hash
      FROM tracks
      ORDER BY artist, album, track_number
    `);
    return stmt.all() as TrackMetadata[];
  }

  getAlbums(): AlbumMetadata[] {
    const stmt = this.db.prepare(`
      SELECT id, album, artist, artwork_hash
      FROM albums
      ORDER BY artist, album
    `);
    return stmt.all() as AlbumMetadata[];
  }

  getPlaylists(): PlaylistMetadata[] {
    const stmt = this.db.prepare(`
      SELECT p.id, p.name, p.created_at, COUNT(pt.track_id) as track_count
      FROM playlists p
      LEFT JOIN playlist_tracks pt ON p.id = pt.playlist_id
      GROUP BY p.id, p.name, p.created_at
      ORDER BY p.created_at DESC
    `);
    return stmt.all() as PlaylistMetadata[];
  }

  getTrackById(id: string): TrackMetadata | null {
    const stmt = this.db.prepare(`
      SELECT id, file_path, title, artist, album, track_number, duration_ms, artwork_hash
      FROM tracks
      WHERE id = ?
    `);
    return (stmt.get(id) as TrackMetadata) || null;
  }

  getTrackByFilePath(filePath: string): TrackMetadata | null {
    const stmt = this.db.prepare(`
      SELECT id, file_path, title, artist, album, track_number, duration_ms, artwork_hash
      FROM tracks
      WHERE file_path = ?
    `);
    return (stmt.get(filePath) as TrackMetadata) || null;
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
}

export default DatabaseManager;


