import { type Database, playbackHistory, songs, eq, desc } from '@vibba/db';
import { generateId } from './utils';

export interface RecordPlaybackOptions {
  songId: string;
  duration?: number;
  completed?: boolean;
  deviceId?: string;
}

/**
 * Playback history manager - tracks what songs have been played
 */
export class HistoryManager {
  private db: Database;
  private deviceId: string;

  constructor(db: Database, deviceId: string) {
    this.db = db;
    this.deviceId = deviceId;
  }

  /**
   * Records a playback event
   */
  async recordPlayback(options: RecordPlaybackOptions) {
    const record = {
      id: generateId(),
      songId: options.songId,
      playedAt: new Date(),
      duration: options.duration,
      completed: options.completed ?? false,
      deviceId: options.deviceId ?? this.deviceId,
      syncedAt: null,
    };

    await this.db.insert(playbackHistory).values(record);
    return record;
  }

  /**
   * Gets recent playback history
   */
  async getRecentHistory(limit: number = 50) {
    const history = await this.db
      .select()
      .from(playbackHistory)
      .orderBy(desc(playbackHistory.playedAt))
      .limit(limit)
      .all();

    const historyWithSongs = [];
    for (const record of history) {
      const song = await this.db.select().from(songs).where(eq(songs.id, record.songId)).get();
      if (song) {
        historyWithSongs.push({
          ...record,
          song,
        });
      }
    }

    return historyWithSongs;
  }

  /**
   * Gets playback history for a specific song
   */
  async getSongHistory(songId: string) {
    return await this.db
      .select()
      .from(playbackHistory)
      .where(eq(playbackHistory.songId, songId))
      .orderBy(desc(playbackHistory.playedAt))
      .all();
  }

  /**
   * Gets most played songs
   */
  async getMostPlayed(limit: number = 20) {
    const allHistory = await this.db.select().from(playbackHistory).all();

    // Count plays per song
    const playCounts = new Map<string, number>();
    for (const record of allHistory) {
      playCounts.set(record.songId, (playCounts.get(record.songId) || 0) + 1);
    }

    // Sort by play count
    const sortedSongs = Array.from(playCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit);

    // Fetch song details
    const mostPlayed = [];
    for (const [songId, playCount] of sortedSongs) {
      const song = await this.db.select().from(songs).where(eq(songs.id, songId)).get();
      if (song) {
        mostPlayed.push({
          ...song,
          playCount,
        });
      }
    }

    return mostPlayed;
  }

  /**
   * Clears all history
   */
  async clearHistory() {
    await this.db.delete(playbackHistory);
  }

  /**
   * Clears history for a specific song
   */
  async clearSongHistory(songId: string) {
    await this.db.delete(playbackHistory).where(eq(playbackHistory.songId, songId));
  }
}
