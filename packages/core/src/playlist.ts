import { type Database, playlists, playlistItems, songs, eq, desc } from '@vibba/db';
import { generateId } from './utils';

export interface CreatePlaylistOptions {
  name: string;
  description?: string;
  coverArt?: string;
  kind?: 'general' | 'beats';
}

/**
 * Playlist manager - handles creating and managing playlists
 */
export class PlaylistManager {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  /**
   * Creates a new playlist
   */
  async createPlaylist(options: CreatePlaylistOptions) {
    const playlist = {
      id: generateId(),
      name: options.name,
      description: options.description,
      coverArt: options.coverArt,
      kind: options.kind || 'general',
      createdAt: new Date(),
      updatedAt: new Date(),
      syncedAt: null,
    };

    await this.db.insert(playlists).values(playlist);
    return playlist;
  }

  /**
   * Gets all playlists with song counts
   */
  async getAllPlaylists() {
    const allPlaylists = await this.db.select().from(playlists).orderBy(desc(playlists.createdAt)).all();

    // Add song count to each playlist
    const playlistsWithCounts = await Promise.all(
      allPlaylists.map(async (playlist) => {
        const items = await this.db
          .select()
          .from(playlistItems)
          .where(eq(playlistItems.playlistId, playlist.id))
          .all();

        return {
          ...playlist,
          songCount: items.length,
        };
      })
    );

    return playlistsWithCounts;
  }

  /**
   * Gets a playlist by ID with its songs
   */
  async getPlaylist(playlistId: string) {
    const playlist = await this.db.select().from(playlists).where(eq(playlists.id, playlistId)).get();

    if (!playlist) {
      return null;
    }

    const items = await this.db
      .select()
      .from(playlistItems)
      .where(eq(playlistItems.playlistId, playlistId))
      .orderBy(playlistItems.position)
      .all();

    const songIds = items.map((item) => item.songId);
    const playlistSongs = [];

    for (const songId of songIds) {
      const song = await this.db.select().from(songs).where(eq(songs.id, songId)).get();
      if (song) {
        playlistSongs.push(song);
      }
    }

    return {
      ...playlist,
      songs: playlistSongs,
    };
  }

  /**
   * Adds a song to a playlist
   */
  async addSongToPlaylist(playlistId: string, songId: string) {
    // Get the current max position
    const items = await this.db
      .select()
      .from(playlistItems)
      .where(eq(playlistItems.playlistId, playlistId))
      .all();

    const maxPosition = items.length > 0 ? Math.max(...items.map((i) => i.position)) : -1;

    const item = {
      id: generateId(),
      playlistId,
      songId,
      position: maxPosition + 1,
      addedAt: new Date(),
    };

    await this.db.insert(playlistItems).values(item);

    // Update playlist's updatedAt
    await this.db
      .update(playlists)
      .set({ updatedAt: new Date() })
      .where(eq(playlists.id, playlistId));

    return item;
  }

  /**
   * Removes a song from a playlist
   */
  async removeSongFromPlaylist(playlistId: string, songId: string) {
    const { and } = await import('@vibba/db');
    await this.db
      .delete(playlistItems)
      .where(and(eq(playlistItems.playlistId, playlistId), eq(playlistItems.songId, songId)));

    // Update playlist's updatedAt
    await this.db
      .update(playlists)
      .set({ updatedAt: new Date() })
      .where(eq(playlists.id, playlistId));
  }

  /**
   * Reorders songs in a playlist
   */
  async reorderPlaylist(playlistId: string, songIds: string[]) {
    // Delete all existing items
    await this.db.delete(playlistItems).where(eq(playlistItems.playlistId, playlistId));

    // Insert with new positions
    for (let i = 0; i < songIds.length; i++) {
      await this.db.insert(playlistItems).values({
        id: generateId(),
        playlistId,
        songId: songIds[i],
        position: i,
        addedAt: new Date(),
      });
    }

    // Update playlist's updatedAt
    await this.db
      .update(playlists)
      .set({ updatedAt: new Date() })
      .where(eq(playlists.id, playlistId));
  }

  /**
   * Deletes a playlist
   */
  async deletePlaylist(playlistId: string) {
    await this.db.delete(playlists).where(eq(playlists.id, playlistId));
    // playlistItems will be cascade deleted
  }

  /**
   * Updates playlist metadata
   */
  async updatePlaylist(playlistId: string, updates: Partial<CreatePlaylistOptions>) {
    await this.db
      .update(playlists)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(playlists.id, playlistId));
  }
}
