import { readdir, readFile } from 'fs/promises';
import { join, extname } from 'path';
import { stat } from 'fs/promises';
import { createHash } from 'crypto';
import DatabaseManager, { TrackMetadata, AlbumMetadata } from './database.js';
import * as mm from 'music-metadata';

export default class Scanner {
  private db: DatabaseManager;
  private supportedFormats = ['.mp3', '.flac', '.ogg', '.wav', '.m4a', '.aac'];

  constructor(db: DatabaseManager) {
    this.db = db;
  }

  async scanLibrary(paths: string[]): Promise<void> {
    for (const path of paths) {
      await this.scanDirectory(path);
    }
  }

  async scanFiles(filePaths: string[]): Promise<TrackMetadata[]> {
    const tracks: TrackMetadata[] = [];
    for (const filePath of filePaths) {
      const ext = extname(filePath).toLowerCase();
      if (this.supportedFormats.includes(ext)) {
        const track = await this.processFile(filePath);
        if (track) {
          tracks.push(track);
        }
      }
    }
    return tracks;
  }

  private async scanDirectory(dirPath: string): Promise<void> {
    try {
      const entries = await readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = join(dirPath, entry.name);
        
        if (entry.isDirectory()) {
          await this.scanDirectory(fullPath);
        } else if (entry.isFile()) {
          const ext = extname(entry.name).toLowerCase();
          if (this.supportedFormats.includes(ext)) {
            await this.processFile(fullPath);
          }
        }
      }
    } catch (error) {
      console.error(`Error scanning directory ${dirPath}:`, error);
    }
  }

  private async processFile(filePath: string): Promise<TrackMetadata | null> {
    try {
      // Check if track already exists by file path
      const existingTrack = this.db.getTrackByFilePath(filePath);
      if (existingTrack) {
        // Track already exists, return it
        return existingTrack;
      }

      const metadata = await mm.parseFile(filePath);
      const { common, format } = metadata;

      const title = common.title || this.getFileName(filePath);
      // Handle artist as both string and array
      const artist = Array.isArray(common.artist) 
        ? (common.artist[0] || 'Unknown Artist')
        : (common.artist || 'Unknown Artist');
      const album = common.album || 'Unknown Album';
      const trackNumber = common.track?.no || null;
      const durationMs = Math.round((format.duration || 0) * 1000);

      // Extract artwork
      let artworkHash: string | null = null;
      if (common.picture && common.picture.length > 0) {
        const picture = common.picture[0];
        artworkHash = this.calculateHash(picture.data);
        const base64Data = picture.data.toString('base64');
        this.db.storeArtwork(artworkHash, base64Data);
      } else {
        // Try to find folder.jpg or cover.jpg
        artworkHash = await this.findCoverArt(filePath);
      }

      // Use file path hash as ID to ensure same file always gets same ID
      const trackId = this.generateTrackId(filePath);
      const albumId = `${artist}_${album}`;

      const track: TrackMetadata = {
        id: trackId,
        file_path: filePath,
        title,
        artist,
        album,
        track_number: trackNumber,
        duration_ms: durationMs,
        artwork_hash: artworkHash,
      };

      this.db.insertTrack(track);

      const albumMetadata: AlbumMetadata = {
        id: albumId,
        album,
        artist,
        artwork_hash: artworkHash,
      };

      this.db.insertAlbum(albumMetadata);
      
      return track;
    } catch (error) {
      console.error(`Error processing file ${filePath}:`, error);
      return null;
    }
  }

  private async findCoverArt(filePath: string): Promise<string | null> {
    try {
      const dir = filePath.substring(0, filePath.lastIndexOf('/'));
      const coverNames = ['folder.jpg', 'cover.jpg', 'album.jpg', 'Folder.jpg', 'Cover.jpg'];
      
      for (const coverName of coverNames) {
        const coverPath = join(dir, coverName);
        try {
          await stat(coverPath);
          const data = await readFile(coverPath);
          const hash = this.calculateHash(data);
          const base64Data = data.toString('base64');
          this.db.storeArtwork(hash, base64Data);
          return hash;
        } catch {
          // File doesn't exist, try next
        }
      }
    } catch (error) {
      // Ignore errors
    }
    return null;
  }

  private calculateHash(data: Buffer): string {
    return createHash('sha256').update(data).digest('hex');
  }

  private generateTrackId(filePath: string): string {
    // Use file path hash as ID to ensure same file always gets same ID
    return createHash('sha256').update(filePath).digest('hex');
  }

  private getFileName(filePath: string): string {
    const name = filePath.substring(filePath.lastIndexOf('/') + 1);
    return name.substring(0, name.lastIndexOf('.')) || name;
  }
}


