import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// Songs table - stores metadata for all music files
export const songs = sqliteTable('songs', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  artist: text('artist'),
  album: text('album'),
  albumArtist: text('album_artist'),
  genre: text('genre'),
  year: integer('year'),
  duration: real('duration'), // in seconds
  trackNumber: integer('track_number'),
  discNumber: integer('disc_number'),
  filePath: text('file_path').notNull().unique(),
  fileSize: integer('file_size'),
  fileFormat: text('file_format'), // mp3, flac, etc.
  bitrate: integer('bitrate'),
  sampleRate: integer('sample_rate'),
  coverArt: text('cover_art'), // base64 or file path
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  lastScannedAt: integer('last_scanned_at', { mode: 'timestamp' }),
});

// Playlists table
export const playlists = sqliteTable('playlists', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  coverArt: text('cover_art'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  syncedAt: integer('synced_at', { mode: 'timestamp' }),
});

// Playlist items - many-to-many relationship between playlists and songs
export const playlistItems = sqliteTable('playlist_items', {
  id: text('id').primaryKey(),
  playlistId: text('playlist_id').notNull().references(() => playlists.id, { onDelete: 'cascade' }),
  songId: text('song_id').notNull().references(() => songs.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  addedAt: integer('added_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Playback history
export const playbackHistory = sqliteTable('playback_history', {
  id: text('id').primaryKey(),
  songId: text('song_id').notNull().references(() => songs.id, { onDelete: 'cascade' }),
  playedAt: integer('played_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  duration: real('duration'), // how long the song was played (in seconds)
  completed: integer('completed', { mode: 'boolean' }).notNull().default(false), // did the song play to the end?
  deviceId: text('device_id'), // which device played it
  syncedAt: integer('synced_at', { mode: 'timestamp' }),
});

// Favorites
export const favorites = sqliteTable('favorites', {
  id: text('id').primaryKey(),
  songId: text('song_id').notNull().references(() => songs.id, { onDelete: 'cascade' }).unique(),
  favoritedAt: integer('favorited_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  syncedAt: integer('synced_at', { mode: 'timestamp' }),
});

// Sync metadata - tracks what's been synced between devices
export const syncMetadata = sqliteTable('sync_metadata', {
  id: text('id').primaryKey(),
  entityType: text('entity_type').notNull(), // 'song', 'playlist', 'favorite', 'history'
  entityId: text('entity_id').notNull(),
  lastSyncedAt: integer('last_synced_at', { mode: 'timestamp' }).notNull(),
  syncHash: text('sync_hash'), // hash to detect changes
  deviceId: text('device_id'),
});

// Device information
export const devices = sqliteTable('devices', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  platform: text('platform').notNull(), // 'mac' or 'android'
  lastSeenAt: integer('last_seen_at', { mode: 'timestamp' }).notNull(),
  syncthingId: text('syncthing_id'),
});

// Downloads table
export const downloads = sqliteTable('downloads', {
  id: text('id').primaryKey(),
  sourceUrl: text('source_url').notNull(),
  title: text('title').notNull(),
  status: text('status').notNull(), // 'queued', 'processing', 'done', 'failed'
  progress: integer('progress').notNull().default(0), // percentage 0-100
  filePath: text('file_path'),
  thumbnailUrl: text('thumbnail_url'),
  duration: real('duration'),
  error: text('error'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});


export type Song = typeof songs.$inferSelect;
export type InsertSong = typeof songs.$inferInsert;
export type Playlist = typeof playlists.$inferSelect;
export type InsertPlaylist = typeof playlists.$inferInsert;
export type PlaylistItem = typeof playlistItems.$inferSelect;
export type InsertPlaylistItem = typeof playlistItems.$inferInsert;
export type PlaybackHistory = typeof playbackHistory.$inferSelect;
export type InsertPlaybackHistory = typeof playbackHistory.$inferInsert;
export type Favorite = typeof favorites.$inferSelect;
export type InsertFavorite = typeof favorites.$inferInsert;
export type SyncMetadata = typeof syncMetadata.$inferSelect;
export type InsertSyncMetadata = typeof syncMetadata.$inferInsert;
export type Device = typeof devices.$inferSelect;
export type InsertDevice = typeof devices.$inferInsert;
export type Download = typeof downloads.$inferSelect;
export type InsertDownload = typeof downloads.$inferInsert;

