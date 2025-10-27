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
        await this.db
          .update(songs)
          .set({ ...song, updatedAt: new Date() })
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

    const allSongs = await this.db.select().from(songs).all();
    const scannedSongs = await scanMusicDirectory({
      directory: this.musicDirectory,
      recursive: true,
      onProgress: this.onProgress,
    });

    let added = 0;
    let updated = 0;

    const existingPaths = new Map(allSongs.map((s) => [s.filePath, s]));

    for (const scannedSong of scannedSongs) {
      const existing = existingPaths.get(scannedSong.filePath);

      if (!existing) {
        // New song
        await this.db.insert(songs).values(scannedSong);
        added++;
      } else if (
        existing.lastScannedAt &&
        (await hasFileChanged(scannedSong.filePath, existing.lastScannedAt))
      ) {
        // Modified song
        await this.db
          .update(songs)
          .set({ ...scannedSong, updatedAt: new Date() })
          .where(eq(songs.id, existing.id));
        updated++;
      }
    }

    // Check for removed files
    let removed = 0;
    const scannedPaths = new Set(scannedSongs.map((s) => s.filePath));

    for (const song of allSongs) {
      if (!scannedPaths.has(song.filePath)) {
        const exists = await fileExists(song.filePath);
        if (!exists) {
          await this.db.delete(songs).where(eq(songs.id, song.id));
          removed++;
        }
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
