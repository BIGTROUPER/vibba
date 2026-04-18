import { type DatabaseConnection } from './client';
import { sql } from 'drizzle-orm';

export async function runMigrations(connection: DatabaseConnection) {
  const { sqlite } = connection;

  // Create tables manually for SQLite
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS songs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      artist TEXT,
      album TEXT,
      album_artist TEXT,
      genre TEXT,
      year INTEGER,
      duration REAL,
      track_number INTEGER,
      disc_number INTEGER,
      file_path TEXT NOT NULL UNIQUE,
      file_size INTEGER,
      file_format TEXT,
      bitrate INTEGER,
      sample_rate INTEGER,
      cover_art TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
      last_scanned_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS playlists (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      cover_art TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
      synced_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS playlist_items (
      id TEXT PRIMARY KEY,
      playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
      song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      added_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS playback_history (
      id TEXT PRIMARY KEY,
      song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
      played_at INTEGER NOT NULL DEFAULT (unixepoch()),
      duration REAL,
      completed INTEGER NOT NULL DEFAULT 0,
      device_id TEXT,
      synced_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id TEXT PRIMARY KEY,
      song_id TEXT NOT NULL UNIQUE REFERENCES songs(id) ON DELETE CASCADE,
      favorited_at INTEGER NOT NULL DEFAULT (unixepoch()),
      synced_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS sync_metadata (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      last_synced_at INTEGER NOT NULL,
      sync_hash TEXT,
      device_id TEXT
    );

    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      platform TEXT NOT NULL,
      last_seen_at INTEGER NOT NULL,
      syncthing_id TEXT
    );

    CREATE TABLE IF NOT EXISTS downloads (
      id TEXT PRIMARY KEY,
      source_url TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      file_path TEXT,
      thumbnail_url TEXT,
      duration REAL,
      error TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

  `);

  console.log('Database tables created successfully');
}
