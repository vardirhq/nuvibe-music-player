import { readdir, readFile } from 'fs/promises';
import { join, extname, sep } from 'path';
import { stat } from 'fs/promises';
import { createHash } from 'crypto';
import DatabaseManager, { TrackMetadata, AlbumMetadata } from './database.js';
import * as mm from 'music-metadata';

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

type ProcessResult =
  | { status: 'imported'; track: TrackMetadata }
  | { status: 'existing'; track: TrackMetadata }
  | { status: 'failed' };

export default class Scanner {
  private db: DatabaseManager;
  private supportedFormats = ['.mp3', '.flac', '.ogg', '.wav', '.m4a', '.aac'];

  constructor(db: DatabaseManager) {
    this.db = db;
  }

  async scanLibrary(
    paths: string[],
    onProgress?: (progress: ScanProgress) => void
  ): Promise<ScanSummary> {
    const summary: ScanSummary = {
      scanned_roots: paths,
      processed_files: 0,
      imported_tracks: 0,
      skipped_tracks: 0,
      failed_files: 0,
      removed_tracks: 0,
      completed_at: 0,
    };
    const scannedFilePaths = new Set<string>();

    for (const path of paths) {
      await this.scanDirectory(path, summary, scannedFilePaths, onProgress);
    }

    summary.removed_tracks = this.cleanupMissingTracks(paths, scannedFilePaths);
    this.db.rebuildAlbumsFromTracks();
    this.db.cleanupOrphanedAlbums();
    summary.completed_at = Date.now();
    return summary;
  }

  async scanFiles(filePaths: string[]): Promise<TrackMetadata[]> {
    const tracks: TrackMetadata[] = [];
    for (const filePath of filePaths) {
      const ext = extname(filePath).toLowerCase();
      if (this.supportedFormats.includes(ext)) {
        const result = await this.processFile(filePath);
        if (result.status !== 'failed') {
          tracks.push(result.track);
        }
      }
    }
    return tracks;
  }

  private async scanDirectory(
    dirPath: string,
    summary: ScanSummary,
    scannedFilePaths: Set<string>,
    onProgress?: (progress: ScanProgress) => void
  ): Promise<void> {
    try {
      const entries = await readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = join(dirPath, entry.name);
        
        if (entry.isDirectory()) {
          await this.scanDirectory(fullPath, summary, scannedFilePaths, onProgress);
        } else if (entry.isFile()) {
          const ext = extname(entry.name).toLowerCase();
          if (this.supportedFormats.includes(ext)) {
            scannedFilePaths.add(fullPath);
            const result = await this.processFile(fullPath);
            summary.processed_files += 1;

            if (result.status === 'imported') {
              summary.imported_tracks += 1;
            } else if (result.status === 'existing') {
              summary.skipped_tracks += 1;
            } else {
              summary.failed_files += 1;
            }

            onProgress?.({
              current_path: fullPath,
              processed_files: summary.processed_files,
              imported_tracks: summary.imported_tracks,
              skipped_tracks: summary.skipped_tracks,
              failed_files: summary.failed_files,
            });
          }
        }
      }
    } catch (error) {
      console.error(`Error scanning directory ${dirPath}:`, error);
    }
  }

  private async processFile(filePath: string): Promise<ProcessResult> {
    try {
      // Check if track already exists by file path
      const existingTrack = this.db.getTrackByFilePath(filePath);
      if (existingTrack) {
        // Track already exists, return it
        return { status: 'existing', track: existingTrack };
      }

      const metadata = await mm.parseFile(filePath);
      const { common, format } = metadata;

      const title = common.title || this.getFileName(filePath);
      // Handle artist as both string and array
      const artist = Array.isArray(common.artist) 
        ? (common.artist[0] || 'Unknown Artist')
        : (common.artist || 'Unknown Artist');
      const album = common.album || 'Unknown Album';
      const albumArtist = Array.isArray(common.albumartist)
        ? (common.albumartist[0] || artist)
        : (common.albumartist || artist);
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
      const track: TrackMetadata = {
        id: trackId,
        file_path: filePath,
        title,
        artist,
        album,
        album_artist: albumArtist,
        track_number: trackNumber,
        duration_ms: durationMs,
        artwork_hash: artworkHash,
      };

      this.db.insertTrack(track);

      const albumMetadata: AlbumMetadata = {
        id: this.generateAlbumId(albumArtist, album),
        album,
        artist,
        album_artist: albumArtist,
        artwork_hash: artworkHash,
      };

      this.db.insertAlbum(albumMetadata);
      
      return { status: 'imported', track };
    } catch (error) {
      console.error(`Error processing file ${filePath}:`, error);
      return { status: 'failed' };
    }
  }

  private cleanupMissingTracks(scannedRoots: string[], scannedFilePaths: Set<string>): number {
    if (!this.db.getAppSettings().library.cleanup_missing_tracks) {
      return 0;
    }

    const tracks = this.db.getTracks();
    let removedTracks = 0;

    for (const track of tracks) {
      if (!this.isWithinAnyRoot(track.file_path, scannedRoots)) {
        continue;
      }

      if (!scannedFilePaths.has(track.file_path)) {
        this.db.deleteTrackByFilePath(track.file_path);
        removedTracks += 1;
      }
    }

    return removedTracks;
  }

  private isWithinAnyRoot(filePath: string, roots: string[]): boolean {
    return roots.some((root) => {
      const normalizedRoot = root.endsWith(sep) ? root : `${root}${sep}`;
      return filePath === root || filePath.startsWith(normalizedRoot);
    });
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

  private generateAlbumId(albumArtist: string, album: string): string {
    return createHash('sha256').update(`${albumArtist}\0${album}`).digest('hex');
  }

  private getFileName(filePath: string): string {
    const name = filePath.substring(filePath.lastIndexOf('/') + 1);
    return name.substring(0, name.lastIndexOf('.')) || name;
  }
}
