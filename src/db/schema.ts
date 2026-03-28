import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const tracks = sqliteTable('tracks', {
  id: text('id').primaryKey(),
  filePath: text('file_path').notNull(),
  title: text('title').notNull(),
  artist: text('artist').notNull(),
  album: text('album').notNull(),
  albumArtist: text('album_artist').notNull(),
  trackNumber: integer('track_number'),
  durationMs: integer('duration_ms').notNull(),
  artworkHash: text('artwork_hash'),
});

export const albums = sqliteTable('albums', {
  id: text('id').primaryKey(),
  album: text('album').notNull(),
  artist: text('artist').notNull(),
  albumArtist: text('album_artist').notNull(),
  artworkHash: text('artwork_hash'),
});

export const playlists = sqliteTable('playlists', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
});

export const playlistTracks = sqliteTable('playlist_tracks', {
  playlistId: text('playlist_id').notNull().references(() => playlists.id),
  trackId: text('track_id').notNull().references(() => tracks.id),
  position: integer('position').notNull(),
});

export const artworkCache = sqliteTable('artwork_cache', {
  hash: text('hash').primaryKey(),
  dataBase64: text('data_base64').notNull(),
});

export type Track = typeof tracks.$inferSelect;
export type Album = typeof albums.$inferSelect;
export type Playlist = typeof playlists.$inferSelect;
export type PlaylistTrack = typeof playlistTracks.$inferSelect;
export type ArtworkCache = typeof artworkCache.$inferSelect;
