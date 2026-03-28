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
    metadata: { title: string; artist: string; album: string; album_artist: string; track_number: number | null }
  ): Promise<void> {
    // Get current track from database
    const track = this.db.getTrackById(trackId);
    if (!track) {
      throw new Error('Track not found');
    }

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
      album_artist: metadata.album_artist,
      track_number: metadata.track_number,
    };

    this.db.insertTrack(updatedTrack);
    this.db.rebuildAlbumsFromTracks();
  }

  async bulkUpdateTrackMetadata(
    trackIds: string[],
    updates: { artist?: string; album?: string; album_artist?: string; renumber_from?: number | null }
  ): Promise<void> {
    for (const [index, trackId] of trackIds.entries()) {
      const track = this.db.getTrackById(trackId);
      if (!track) {
        console.warn(`Track ${trackId} not found, skipping`);
        continue;
      }

      // Only update fields that are provided
      const updatedMetadata = {
        title: track.title,
        artist: updates.artist !== undefined ? updates.artist : track.artist,
        album: updates.album !== undefined ? updates.album : track.album,
        album_artist: updates.album_artist !== undefined ? updates.album_artist : track.album_artist,
        track_number: updates.renumber_from !== undefined && updates.renumber_from !== null ? updates.renumber_from + index : track.track_number,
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
        album_artist: updatedMetadata.album_artist,
        track_number: updatedMetadata.track_number,
      };

      this.db.insertTrack(updatedTrack);
    }
    this.db.rebuildAlbumsFromTracks();
  }

  private async updateMP3Metadata(
    filePath: string,
    metadata: { title: string; artist: string; album: string; album_artist: string; track_number: number | null }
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
        performerInfo: metadata.album_artist,
        band: metadata.album_artist,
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
