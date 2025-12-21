import { extname } from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import DatabaseManager, { TrackMetadata } from './database.js';

// node-id3 is a CommonJS module, so we use createRequire to import it
const require = createRequire(import.meta.url);
const ID3 = require('node-id3');

// Verify ID3 is loaded correctly
if (!ID3 || typeof ID3.read !== 'function' || typeof ID3.write !== 'function') {
  console.error('Failed to load node-id3 correctly. ID3 object:', ID3);
  throw new Error('node-id3 module not loaded correctly');
}

export default class MetadataEditor {
  private db: DatabaseManager;

  constructor(db: DatabaseManager) {
    this.db = db;
  }

  async updateTrackMetadata(
    trackId: string,
    metadata: { title: string; artist: string; album: string; track_number: number | null }
  ): Promise<void> {
    // Get current track from database
    const track = this.db.getTrackById(trackId);
    if (!track) {
      throw new Error('Track not found');
    }

    // Store old album ID for cleanup
    const oldAlbumId = `${track.artist}_${track.album}`;

    // Update file metadata
    const ext = extname(track.file_path).toLowerCase();
    
    if (ext === '.mp3') {
      await this.updateMP3Metadata(track.file_path, metadata);
    } else {
      // For other formats, we'll just update the database
      // Full file metadata editing for other formats would require additional libraries
      console.warn(`Metadata editing for ${ext} files is limited to database updates only`);
    }

    // Update database
    const updatedTrack: TrackMetadata = {
      ...track,
      title: metadata.title,
      artist: metadata.artist,
      album: metadata.album,
      track_number: metadata.track_number,
    };

    this.db.insertTrack(updatedTrack);

    // Create/update new album
    const newAlbumId = `${metadata.artist}_${metadata.album}`;
    const existingAlbum = this.db.getAlbums().find(a => a.id === newAlbumId);
    if (!existingAlbum) {
      // Create new album entry
      this.db.insertAlbum({
        id: newAlbumId,
        album: metadata.album,
        artist: metadata.artist,
        artwork_hash: track.artwork_hash,
      });
    }

    // Clean up old album if it's different and has no tracks
    if (oldAlbumId !== newAlbumId) {
      const oldAlbumTracks = this.db.getTracksByAlbum(oldAlbumId);
      if (oldAlbumTracks.length === 0) {
        this.db.deleteAlbum(oldAlbumId);
        console.log(`Cleaned up orphaned album: ${oldAlbumId}`);
      }
    }
  }

  async bulkUpdateTrackMetadata(
    trackIds: string[],
    updates: { artist?: string; album?: string }
  ): Promise<void> {
    const oldAlbumIds = new Set<string>();
    
    for (const trackId of trackIds) {
      const track = this.db.getTrackById(trackId);
      if (!track) {
        console.warn(`Track ${trackId} not found, skipping`);
        continue;
      }

      // Store old album ID for cleanup
      const oldAlbumId = `${track.artist}_${track.album}`;
      oldAlbumIds.add(oldAlbumId);

      // Only update fields that are provided
      const updatedMetadata = {
        title: track.title,
        artist: updates.artist !== undefined ? updates.artist : track.artist,
        album: updates.album !== undefined ? updates.album : track.album,
        track_number: track.track_number,
      };

      // Update file metadata if MP3
      const ext = extname(track.file_path).toLowerCase();
      if (ext === '.mp3') {
        try {
          await this.updateMP3Metadata(track.file_path, updatedMetadata);
        } catch (error) {
          console.error(`Failed to update file metadata for ${track.file_path}:`, error);
          // Continue with database update even if file update fails
        }
      }

      // Update database
      const updatedTrack: TrackMetadata = {
        ...track,
        artist: updatedMetadata.artist,
        album: updatedMetadata.album,
      };

      this.db.insertTrack(updatedTrack);

      // Create/update new album
      const newAlbumId = `${updatedMetadata.artist}_${updatedMetadata.album}`;
      const existingAlbum = this.db.getAlbums().find(a => a.id === newAlbumId);
      if (!existingAlbum) {
        this.db.insertAlbum({
          id: newAlbumId,
          album: updatedMetadata.album,
          artist: updatedMetadata.artist,
          artwork_hash: track.artwork_hash,
        });
      }
    }

    // Clean up old albums that no longer have tracks
    for (const oldAlbumId of oldAlbumIds) {
      const tracks = this.db.getTracksByAlbum(oldAlbumId);
      if (tracks.length === 0) {
        this.db.deleteAlbum(oldAlbumId);
      }
    }
  }

  private async updateMP3Metadata(
    filePath: string,
    metadata: { title: string; artist: string; album: string; track_number: number | null }
  ): Promise<void> {
    try {
      // Read existing tags
      const existingTags = ID3.read(filePath) || {};
      
      // Create updated tags - node-id3 uses specific field names
      const tags: any = {
        ...existingTags,
        title: metadata.title,
        artist: metadata.artist,
        album: metadata.album,
      };

      // Add track number if provided
      if (metadata.track_number !== null) {
        tags.trackNumber = metadata.track_number.toString();
      }

      // Write tags to file
      const success = ID3.write(tags, filePath);
      if (!success) {
        throw new Error('Failed to write ID3 tags');
      }
    } catch (error) {
      console.error('Error updating MP3 metadata:', error);
      throw error;
    }
  }
}

