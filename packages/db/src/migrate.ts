import { type DatabaseConnection } from './client';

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
      bpm INTEGER,
      musical_key TEXT,
      is_beat INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
      last_scanned_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS playlists (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      cover_art TEXT,
      kind TEXT NOT NULL DEFAULT 'general',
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

    CREATE TABLE IF NOT EXISTS lyrics (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      lane TEXT NOT NULL DEFAULT 'dark-carti',
      bpm INTEGER,
      musical_key TEXT,
      tags TEXT,
      song_id TEXT REFERENCES songs(id) ON DELETE SET NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS style_dictionary (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      lane TEXT NOT NULL,
      text TEXT NOT NULL,
      rhyme_group TEXT NOT NULL,
      syllables INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS studio_projects (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      bpm INTEGER NOT NULL DEFAULT 140,
      time_sig_num INTEGER NOT NULL DEFAULT 4,
      time_sig_den INTEGER NOT NULL DEFAULT 4,
      musical_key TEXT NOT NULL DEFAULT 'F# min',
      master_volume_db REAL NOT NULL DEFAULT 0,
      mastering_preset TEXT NOT NULL DEFAULT 'none',
      snap_to_grid INTEGER NOT NULL DEFAULT 1,
      metronome_enabled INTEGER NOT NULL DEFAULT 0,
      count_in_bars INTEGER NOT NULL DEFAULT 1,
      loop_enabled INTEGER NOT NULL DEFAULT 0,
      loop_start_bar REAL NOT NULL DEFAULT 1,
      loop_end_bar REAL NOT NULL DEFAULT 9,
      lyrics_id TEXT REFERENCES lyrics(id) ON DELETE SET NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS studio_tracks (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES studio_projects(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      track_type TEXT NOT NULL DEFAULT 'vocal',
      volume_db REAL NOT NULL DEFAULT 0,
      pan INTEGER NOT NULL DEFAULT 0,
      reverb_send INTEGER NOT NULL DEFAULT 0,
      muted INTEGER NOT NULL DEFAULT 0,
      solo INTEGER NOT NULL DEFAULT 0,
      armed INTEGER NOT NULL DEFAULT 0,
      monitoring INTEGER NOT NULL DEFAULT 0,
      fx_preset_name TEXT NOT NULL DEFAULT 'None',
      fx_blend INTEGER NOT NULL DEFAULT 100,
      fx_bypass INTEGER NOT NULL DEFAULT 0,
      fx_chain_json TEXT NOT NULL DEFAULT '[]',
      autopitch_enabled INTEGER NOT NULL DEFAULT 0,
      autopitch_style TEXT NOT NULL DEFAULT 'Dark Carti',
      autopitch_amount INTEGER NOT NULL DEFAULT 88,
      autopitch_retune_ms REAL NOT NULL DEFAULT 4,
      autopitch_formant REAL NOT NULL DEFAULT 0,
      autopitch_humanize INTEGER NOT NULL DEFAULT 12,
      color TEXT NOT NULL DEFAULT '#24CF5F',
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS studio_clips (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES studio_projects(id) ON DELETE CASCADE,
      track_id TEXT NOT NULL REFERENCES studio_tracks(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      start_seconds REAL NOT NULL DEFAULT 0,
      offset_seconds REAL NOT NULL DEFAULT 0,
      duration_seconds REAL NOT NULL DEFAULT 0,
      source_duration_seconds REAL NOT NULL DEFAULT 0,
      gain_db REAL NOT NULL DEFAULT 0,
      pitch_semitones REAL NOT NULL DEFAULT 0,
      playback_rate REAL NOT NULL DEFAULT 1,
      fade_in_seconds REAL NOT NULL DEFAULT 0,
      fade_out_seconds REAL NOT NULL DEFAULT 0,
      reversed INTEGER NOT NULL DEFAULT 0,
      muted INTEGER NOT NULL DEFAULT 0,
      peaks_json TEXT NOT NULL DEFAULT '[]',
      color TEXT NOT NULL DEFAULT '#24CF5F',
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS studio_presets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      author TEXT NOT NULL DEFAULT 'BIGTROUPER',
      category TEXT NOT NULL DEFAULT 'Vocal',
      fx_chain_json TEXT NOT NULL,
      is_builtin INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS studio_snapshots (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES studio_projects(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'auto',
      track_count INTEGER NOT NULL DEFAULT 0,
      clip_count INTEGER NOT NULL DEFAULT 0,
      snapshot_json TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    );
  `);

  // Safe additive column migrations for existing databases
  const alterStatements = [
    `ALTER TABLE songs ADD COLUMN bpm INTEGER`,
    `ALTER TABLE songs ADD COLUMN musical_key TEXT`,
    `ALTER TABLE songs ADD COLUMN is_beat INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE playlists ADD COLUMN kind TEXT NOT NULL DEFAULT 'general'`,
    `ALTER TABLE studio_projects ADD COLUMN artist TEXT NOT NULL DEFAULT 'BIGTROUPER'`,
    `ALTER TABLE studio_projects ADD COLUMN album TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE studio_projects ADD COLUMN genre TEXT NOT NULL DEFAULT 'Hip-Hop / Rap'`,
    `ALTER TABLE studio_projects ADD COLUMN producer TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE studio_projects ADD COLUMN songwriters TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE studio_projects ADD COLUMN isrc TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE studio_projects ADD COLUMN upc TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE studio_projects ADD COLUMN copyright TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE studio_projects ADD COLUMN explicit INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE studio_projects ADD COLUMN cover_art TEXT`,
    `ALTER TABLE studio_projects ADD COLUMN sample_rate INTEGER NOT NULL DEFAULT 48000`,
    `ALTER TABLE studio_projects ADD COLUMN bit_depth INTEGER NOT NULL DEFAULT 24`,
    `ALTER TABLE studio_projects ADD COLUMN loudness_target TEXT NOT NULL DEFAULT 'streaming-14'`,
    `ALTER TABLE studio_projects ADD COLUMN input_latency_ms INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE studio_projects ADD COLUMN reference_song_id TEXT`,
    `ALTER TABLE studio_projects ADD COLUMN checklist_json TEXT NOT NULL DEFAULT '{}'`,
    `ALTER TABLE studio_projects ADD COLUMN description TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE studio_projects ADD COLUMN tags TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE studio_projects ADD COLUMN record_label TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE studio_projects ADD COLUMN release_date TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE studio_projects ADD COLUMN last_metrics_json TEXT NOT NULL DEFAULT 'null'`,
    `ALTER TABLE studio_projects ADD COLUMN collected_at INTEGER`,
    `ALTER TABLE studio_tracks ADD COLUMN bus_group TEXT NOT NULL DEFAULT 'master'`,
    `ALTER TABLE studio_tracks ADD COLUMN sidechain_ducking INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE studio_tracks ADD COLUMN automation_json TEXT NOT NULL DEFAULT '[]'`,
    `ALTER TABLE studio_tracks ADD COLUMN autopitch_retune_ms REAL NOT NULL DEFAULT 4`,
    `ALTER TABLE studio_tracks ADD COLUMN autopitch_formant REAL NOT NULL DEFAULT 0`,
    `ALTER TABLE studio_tracks ADD COLUMN autopitch_humanize INTEGER NOT NULL DEFAULT 12`,
  ];

  for (const stmt of alterStatements) {
    try {
      sqlite.exec(stmt);
    } catch {
      // Column already exists
    }
  }

  console.log('Database tables created successfully');
}
