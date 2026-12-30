import { type Database, songs, eq, desc } from '@vibba/db';
import { scanMusicDirectory, hasFileChanged, fileExists, type ScannedSong } from './scanner';

export interface LibraryOptions {
  db: Database;
  musicDirectory: string;
  onProgress?: (current: number, total: number, file: string) => void;
}

/**
 * Music library manager - handles scanning, indexing, and querying songs
 */
export class MusicLibrary {
  private db: Database;
  private musicDirectory: string;
  private onProgress?: (current: number, total: number, file: string) => void;

  constructor(options: LibraryOptions) {
    this.db = options.db;
    this.musicDirectory = options.musicDirectory;
    this.onProgress = options.onProgress;
  }

  /**
   * Performs a full scan of the music directory
   */
  async fullScan(): Promise<{ added: number; updated: number; removed: number }> {
    console.log(`Scanning music directory: ${this.musicDirectory}`);

    const scannedSongs = await scanMusicDirectory({
      directory: this.musicDirectory,
      recursive: true,
      onProgress: this.onProgress,
      onError: (error, file) => {
        console.error(`Error scanning ${file}:`, error);
      },
    });

    let added = 0;
    let updated = 0;

    // Add or update songs in database
    for (const song of scannedSongs) {
      const existing = await this.db
        .select()
        .from(songs)
        .where(eq(songs.filePath, song.filePath))
        .get();

      if (existing) {
        // Remove ID from updated data to preserve the existing primary key
        // and avoid foreign key constraint violations
        const { id, ...songData } = song;
        await this.db
          .update(songs)
          .set({ ...songData, updatedAt: new Date() })
          .where(eq(songs.id, existing.id));
        updated++;
      } else {

        await this.db.insert(songs).values(song);
        added++;
      }
    }

    // Remove songs that no longer exist
    const allSongs = await this.db.select().from(songs).all();
    const scannedPaths = new Set(scannedSongs.map((s) => s.filePath));
    let removed = 0;

    for (const song of allSongs) {
      if (!scannedPaths.has(song.filePath)) {
        const exists = await fileExists(song.filePath);
        if (!exists) {
          await this.db.delete(songs).where(eq(songs.id, song.id));
          removed++;
        }
      }
    }

    console.log(`Scan complete: ${added} added, ${updated} updated, ${removed} removed`);

    return { added, updated, removed };
  }

  /**
   * Performs an incremental scan - only checks files that might have changed
   */
  async incrementalScan(): Promise<{ added: number; updated: number; removed: number }> {
    console.log('Performing incremental scan...');

    // 1. Get all current files in directory
    const { findMusicFiles, extractMetadata } = await import('./scanner');
    const diskFiles = await findMusicFiles(this.musicDirectory, true);
    
    // 2. Get all songs from DB to map and compare
    const allSongs = await this.db.select().from(songs).all();
    const dbSongsMap = new Map(allSongs.map((s) => [s.filePath, s]));
    
    let added = 0;
    let updated = 0;
    let removed = 0;

    // 3. Process disk files: Check for New or Modified
    for (let i = 0; i < diskFiles.length; i++) {
        const filePath = diskFiles[i];
        const existing = dbSongsMap.get(filePath);

        this.onProgress?.(i + 1, diskFiles.length, filePath);

        try {
            if (!existing) {
                // New file: extract metadata and insert
                const song = await extractMetadata(filePath);
                await this.db.insert(songs).values(song);
                added++;
            } else if (existing.lastScannedAt && await hasFileChanged(filePath, existing.lastScannedAt)) {
                // Modified file: extract metadata and update
                const song = await extractMetadata(filePath);
                // Remove ID from updated data to preserve the existing primary key
                const { id, ...songData } = song;
                await this.db.update(songs)
                    .set({ ...songData, updatedAt: new Date() })
                    .where(eq(songs.id, existing.id));
                updated++;
            }

        } catch (err) {
            console.error(`Error processing file ${filePath}:`, err);
            // Skip this file but continue scan
        }
    }

    // 4. Check for removed files (in DB but not on disk)
    const diskFilesSet = new Set(diskFiles);
    for (const song of allSongs) {
        if (!diskFilesSet.has(song.filePath)) {
            await this.db.delete(songs).where(eq(songs.id, song.id));
            removed++;
        }
    }

    console.log(`Incremental scan complete: ${added} added, ${updated} updated, ${removed} removed`);
    return { added, updated, removed };
  }

  /**
   * Gets all songs in the library
   */
  async getAllSongs() {
    return await this.db.select().from(songs).orderBy(desc(songs.createdAt)).all();
  }

  /**
   * Searches songs by title, artist, or album
   */
  async search(query: string) {
    const lowerQuery = query.toLowerCase();
    const allSongs = await this.getAllSongs();

    return allSongs.filter(
      (song) =>
        song.title.toLowerCase().includes(lowerQuery) ||
        song.artist?.toLowerCase().includes(lowerQuery) ||
        song.album?.toLowerCase().includes(lowerQuery)
    );
  }

  /**
   * Gets songs by artist
   */
  async getSongsByArtist(artist: string) {
    const allSongs = await this.getAllSongs();
    return allSongs.filter((song) => song.artist === artist);
  }

  /**
   * Gets songs by album
   */
  async getSongsByAlbum(album: string) {
    const allSongs = await this.getAllSongs();
    return allSongs.filter((song) => song.album === album);
  }

  /**
   * Updates editable beat/song metadata (BPM, key, beat flag)
   */
  async updateSongMeta(
    songId: string,
    updates: { bpm?: number | null; musicalKey?: string | null; isBeat?: boolean }
  ) {
    await this.db
      .update(songs)
      .set({
        ...(updates.bpm !== undefined ? { bpm: updates.bpm } : {}),
        ...(updates.musicalKey !== undefined ? { musicalKey: updates.musicalKey } : {}),
        ...(updates.isBeat !== undefined ? { isBeat: updates.isBeat } : {}),
        updatedAt: new Date(),
      })
      .where(eq(songs.id, songId));

    return await this.db.select().from(songs).where(eq(songs.id, songId)).get();
  }

  /**
   * Gets all unique artists
   */
  async getArtists() {
    const allSongs = await this.getAllSongs();
    const artists = new Set(allSongs.map((s) => s.artist).filter((a): a is string => !!a));
    return Array.from(artists).sort();
  }

  /**
   * Gets all unique albums
   */
  async getAlbums() {
    const allSongs = await this.getAllSongs();
    const albums = new Set(allSongs.map((s) => s.album).filter((a): a is string => !!a));
    return Array.from(albums).sort();
  }
}
