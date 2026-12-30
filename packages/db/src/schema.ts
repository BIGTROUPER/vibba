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
  bpm: integer('bpm'),
  musicalKey: text('musical_key'),
  isBeat: integer('is_beat', { mode: 'boolean' }).notNull().default(false),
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
  kind: text('kind').notNull().default('general'), // 'general' | 'beats'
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

// Lyrics drafts & finished tracks — attachable to any song/beat
export const lyrics = sqliteTable('lyrics', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  lane: text('lane').notNull().default('dark-carti'),
  bpm: integer('bpm'),
  musicalKey: text('musical_key'),
  tags: text('tags'), // JSON string array
  songId: text('song_id').references(() => songs.id, { onDelete: 'set null' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Style dictionary entries for randomized lyric generation
export const styleDictionary = sqliteTable('style_dictionary', {
  id: text('id').primaryKey(),
  category: text('category').notNull(), // 'hook_line', 'verse_line', 'adlib', 'echo_word', 'tag'
  lane: text('lane').notNull(), // 'dark-carti' | 'luxury-chrome' | 'save-me-melodic' | 'mantra-greats' | 'purple-chaos' | 'gothic-future'
  text: text('text').notNull(),
  rhymeGroup: text('rhyme_group').notNull(),
  syllables: integer('syllables'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Offline Multi-Track Studio Projects
export const studioProjects = sqliteTable('studio_projects', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  bpm: integer('bpm').notNull().default(140),
  timeSigNum: integer('time_sig_num').notNull().default(4),
  timeSigDen: integer('time_sig_den').notNull().default(4),
  musicalKey: text('musical_key').notNull().default('F# min'),
  masterVolumeDb: real('master_volume_db').notNull().default(0),
  masteringPreset: text('mastering_preset').notNull().default('none'),
  snapToGrid: integer('snap_to_grid', { mode: 'boolean' }).notNull().default(true),
  metronomeEnabled: integer('metronome_enabled', { mode: 'boolean' }).notNull().default(false),
  countInBars: integer('count_in_bars').notNull().default(1),
  loopEnabled: integer('loop_enabled', { mode: 'boolean' }).notNull().default(false),
  loopStartBar: real('loop_start_bar').notNull().default(1),
  loopEndBar: real('loop_end_bar').notNull().default(9),
  lyricsId: text('lyrics_id').references(() => lyrics.id, { onDelete: 'set null' }),
  artist: text('artist').notNull().default('BIGTROUPER'),
  album: text('album').notNull().default(''),
  genre: text('genre').notNull().default('Hip-Hop / Rap'),
  producer: text('producer').notNull().default(''),
  songwriters: text('songwriters').notNull().default(''),
  isrc: text('isrc').notNull().default(''),
  upc: text('upc').notNull().default(''),
  copyright: text('copyright').notNull().default(''),
  explicit: integer('explicit', { mode: 'boolean' }).notNull().default(true),
  coverArt: text('cover_art'),
  sampleRate: integer('sample_rate').notNull().default(48000),
  bitDepth: integer('bit_depth').notNull().default(24),
  loudnessTarget: text('loudness_target').notNull().default('streaming-14'),
  inputLatencyMs: integer('input_latency_ms').notNull().default(0),
  referenceSongId: text('reference_song_id'),
  checklistJson: text('checklist_json').notNull().default('{}'),
  description: text('description').notNull().default(''),
  tags: text('tags').notNull().default(''),
  recordLabel: text('record_label').notNull().default(''),
  releaseDate: text('release_date').notNull().default(''),
  lastMetricsJson: text('last_metrics_json').notNull().default('null'),
  collectedAt: integer('collected_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Studio Tracks
export const studioTracks = sqliteTable('studio_tracks', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull().references(() => studioProjects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  position: integer('position').notNull().default(0),
  trackType: text('track_type').notNull().default('vocal'), // 'beat' | 'vocal'
  volumeDb: real('volume_db').notNull().default(0),
  pan: integer('pan').notNull().default(0), // -100 to 100
  reverbSend: integer('reverb_send').notNull().default(0), // 0 to 100
  muted: integer('muted', { mode: 'boolean' }).notNull().default(false),
  solo: integer('solo', { mode: 'boolean' }).notNull().default(false),
  armed: integer('armed', { mode: 'boolean' }).notNull().default(false),
  monitoring: integer('monitoring', { mode: 'boolean' }).notNull().default(false),
  fxPresetName: text('fx_preset_name').notNull().default('None'),
  fxBlend: integer('fx_blend').notNull().default(100),
  fxBypass: integer('fx_bypass', { mode: 'boolean' }).notNull().default(false),
  fxChainJson: text('fx_chain_json').notNull().default('[]'),
  autopitchEnabled: integer('autopitch_enabled', { mode: 'boolean' }).notNull().default(false),
  autopitchStyle: text('autopitch_style').notNull().default('Dark Carti'),
  autopitchAmount: integer('autopitch_amount').notNull().default(88),
  autopitchRetuneMs: real('autopitch_retune_ms').notNull().default(4),
  autopitchFormant: real('autopitch_formant').notNull().default(0),
  autopitchHumanize: integer('autopitch_humanize').notNull().default(12),
  busGroup: text('bus_group').notNull().default('master'),
  sidechainDucking: integer('sidechain_ducking', { mode: 'boolean' }).notNull().default(false),
  automationJson: text('automation_json').notNull().default('[]'),
  color: text('color').notNull().default('#24CF5F'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Studio Audio Clips / Regions
export const studioClips = sqliteTable('studio_clips', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull().references(() => studioProjects.id, { onDelete: 'cascade' }),
  trackId: text('track_id').notNull().references(() => studioTracks.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  filePath: text('file_path').notNull(),
  startSeconds: real('start_seconds').notNull().default(0),
  offsetSeconds: real('offset_seconds').notNull().default(0),
  durationSeconds: real('duration_seconds').notNull().default(0),
  sourceDurationSeconds: real('source_duration_seconds').notNull().default(0),
  gainDb: real('gain_db').notNull().default(0),
  pitchSemitones: real('pitch_semitones').notNull().default(0),
  playbackRate: real('playback_rate').notNull().default(1),
  fadeInSeconds: real('fade_in_seconds').notNull().default(0),
  fadeOutSeconds: real('fade_out_seconds').notNull().default(0),
  reversed: integer('reversed', { mode: 'boolean' }).notNull().default(false),
  muted: integer('muted', { mode: 'boolean' }).notNull().default(false),
  peaksJson: text('peaks_json').notNull().default('[]'),
  color: text('color').notNull().default('#24CF5F'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Saved FX Chain Presets (BandLab imports + Custom)
export const studioPresets = sqliteTable('studio_presets', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description'),
  author: text('author').notNull().default('BIGTROUPER'),
  category: text('category').notNull().default('Vocal'),
  fxChainJson: text('fx_chain_json').notNull(),
  isBuiltin: integer('is_builtin', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Studio Session History & Manual Version Snapshots
export const studioSnapshots = sqliteTable('studio_snapshots', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull().references(() => studioProjects.id, { onDelete: 'cascade' }),
  label: text('label').notNull(),
  kind: text('kind').notNull().default('auto'), // 'auto' | 'manual'
  trackCount: integer('track_count').notNull().default(0),
  clipCount: integer('clip_count').notNull().default(0),
  snapshotJson: text('snapshot_json').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`CURRENT_TIMESTAMP`),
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
export type Lyric = typeof lyrics.$inferSelect;
export type InsertLyric = typeof lyrics.$inferInsert;
export type StyleDictionaryEntry = typeof styleDictionary.$inferSelect;
export type InsertStyleDictionaryEntry = typeof styleDictionary.$inferInsert;
export type StudioProject = typeof studioProjects.$inferSelect;
export type InsertStudioProject = typeof studioProjects.$inferInsert;
export type StudioTrack = typeof studioTracks.$inferSelect;
export type InsertStudioTrack = typeof studioTracks.$inferInsert;
export type StudioClip = typeof studioClips.$inferSelect;
export type InsertStudioClip = typeof studioClips.$inferInsert;
export type StudioPreset = typeof studioPresets.$inferSelect;
export type InsertStudioPreset = typeof studioPresets.$inferInsert;
export type StudioSnapshot = typeof studioSnapshots.$inferSelect;
export type InsertStudioSnapshot = typeof studioSnapshots.$inferInsert;
