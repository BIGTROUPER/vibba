import { type Database, favorites, songs, eq } from '@vibba/db';
import { generateId } from './utils';

/**
 * Favorites manager - handles favoriting/unfavoriting songs
 */
export class FavoritesManager {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  /**
   * Adds a song to favorites
   */
  async addFavorite(songId: string) {
    const existing = await this.db.select().from(favorites).where(eq(favorites.songId, songId)).get();

    if (existing) {
      return existing;
    }

    const favorite = {
      id: generateId(),
      songId,
      favoritedAt: new Date(),
      syncedAt: null,
    };

    await this.db.insert(favorites).values(favorite);
    return favorite;
  }

  /**
   * Removes a song from favorites
   */
  async removeFavorite(songId: string) {
    await this.db.delete(favorites).where(eq(favorites.songId, songId));
  }

  /**
   * Checks if a song is favorited
   */
  async isFavorite(songId: string): Promise<boolean> {
    const favorite = await this.db.select().from(favorites).where(eq(favorites.songId, songId)).get();
    return !!favorite;
  }

  /**
   * Gets all favorite songs
   */
  async getAllFavorites() {
    const allFavorites = await this.db.select().from(favorites).all();

    const favoriteSongs = [];
    for (const fav of allFavorites) {
      const song = await this.db.select().from(songs).where(eq(songs.id, fav.songId)).get();
      if (song) {
        favoriteSongs.push({
          ...song,
          favoritedAt: fav.favoritedAt,
        });
      }
    }

    return favoriteSongs;
  }

  /**
   * Toggles favorite status for a song
   */
  async toggleFavorite(songId: string) {
    const isFav = await this.isFavorite(songId);

    if (isFav) {
      await this.removeFavorite(songId);
      return false;
    } else {
      await this.addFavorite(songId);
      return true;
    }
  }
}
