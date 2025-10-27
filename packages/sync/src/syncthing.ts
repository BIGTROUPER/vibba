/**
 * Syncthing integration for Vibba
 *
 * This module provides a bridge between Vibba and Syncthing for syncing
 * music files and metadata across devices.
 *
 * Setup:
 * 1. Install Syncthing on both Mac and Android
 * 2. Configure two folders to sync:
 *    - Music folder (your actual music files)
 *    - Metadata folder (contains exported DB snapshots, playlists JSON, etc.)
 * 3. Use this module to export/import metadata and detect sync events
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { type Database, playlists, favorites, playbackHistory, devices } from '@vibba/db';

function generateId(): string {
  return crypto.randomBytes(16).toString('base64url');
}

export interface SyncthingConfig {
  metadataDir: string;
  musicDir: string;
  deviceId: string;
  deviceName: string;
  platform: 'mac' | 'android';
}

export interface SyncStatus {
  lastSync: Date | null;
  pendingChanges: number;
  isConnected: boolean;
}

/**
 * Syncthing integration manager
 */
export class SyncthingManager {
  private db: Database;
  private config: SyncthingConfig;

  constructor(db: Database, config: SyncthingConfig) {
    this.db = db;
    this.config = config;
  }

  /**
   * Initializes the sync directory structure
   */
  async initialize() {
    // Create metadata directory if it doesn't exist
    await fs.promises.mkdir(this.config.metadataDir, { recursive: true });

    // Create subdirectories for different data types
    const dirs = ['playlists', 'favorites', 'history', 'devices'];
    for (const dir of dirs) {
      await fs.promises.mkdir(path.join(this.config.metadataDir, dir), { recursive: true });
    }

    // Register this device
    await this.registerDevice();
  }

  /**
   * Registers the current device
   */
  private async registerDevice() {
    const deviceFile = path.join(this.config.metadataDir, 'devices', `${this.config.deviceId}.json`);

    const deviceInfo = {
      id: this.config.deviceId,
      name: this.config.deviceName,
      platform: this.config.platform,
      lastSeenAt: new Date().toISOString(),
      syncthingId: null,
    };

    await fs.promises.writeFile(deviceFile, JSON.stringify(deviceInfo, null, 2));

    // Also update in database
    const existing = await this.db.select().from(devices).where(eq(devices.id, this.config.deviceId)).get();

    if (existing) {
      await this.db
        .update(devices)
        .set({ lastSeenAt: new Date() })
        .where(eq(devices.id, this.config.deviceId));
    } else {
      await this.db.insert(devices).values({
        id: this.config.deviceId,
        name: this.config.deviceName,
        platform: this.config.platform,
        lastSeenAt: new Date(),
        syncthingId: null,
      });
    }
  }

  /**
   * Exports playlists to sync folder
   */
  async exportPlaylists() {
    const allPlaylists = await this.db.select().from(playlists).all();

    for (const playlist of allPlaylists) {
      const playlistFile = path.join(
        this.config.metadataDir,
        'playlists',
        `${playlist.id}.json`
      );

      const playlistData = {
        ...playlist,
        updatedAt: playlist.updatedAt?.toISOString(),
        createdAt: playlist.createdAt?.toISOString(),
        syncedAt: new Date().toISOString(),
      };

      await fs.promises.writeFile(playlistFile, JSON.stringify(playlistData, null, 2));
    }

    console.log(`Exported ${allPlaylists.length} playlists`);
  }

  /**
   * Imports playlists from sync folder
   */
  async importPlaylists() {
    const playlistsDir = path.join(this.config.metadataDir, 'playlists');
    const files = await fs.promises.readdir(playlistsDir);

    let imported = 0;

    for (const file of files) {
      if (!file.endsWith('.json')) continue;

      const filePath = path.join(playlistsDir, file);
      const content = await fs.promises.readFile(filePath, 'utf-8');
      const playlistData = JSON.parse(content);

      const existing = await this.db
        .select()
        .from(playlists)
        .where(eq(playlists.id, playlistData.id))
        .get();

      const playlist = {
        ...playlistData,
        updatedAt: new Date(playlistData.updatedAt),
        createdAt: new Date(playlistData.createdAt),
        syncedAt: new Date(playlistData.syncedAt),
      };

      if (!existing) {
        await this.db.insert(playlists).values(playlist);
        imported++;
      } else if (new Date(playlistData.updatedAt) > new Date(existing.updatedAt)) {
        await this.db.update(playlists).set(playlist).where(eq(playlists.id, playlistData.id));
        imported++;
      }
    }

    console.log(`Imported ${imported} playlists`);
  }

  /**
   * Exports favorites to sync folder
   */
  async exportFavorites() {
    const allFavorites = await this.db.select().from(favorites).all();

    const favoritesFile = path.join(this.config.metadataDir, 'favorites', 'favorites.json');

    const favoritesData = allFavorites.map((fav) => ({
      ...fav,
      favoritedAt: fav.favoritedAt?.toISOString(),
      syncedAt: new Date().toISOString(),
    }));

    await fs.promises.writeFile(favoritesFile, JSON.stringify(favoritesData, null, 2));
    console.log(`Exported ${allFavorites.length} favorites`);
  }

  /**
   * Imports favorites from sync folder
   */
  async importFavorites() {
    const favoritesFile = path.join(this.config.metadataDir, 'favorites', 'favorites.json');

    try {
      const content = await fs.promises.readFile(favoritesFile, 'utf-8');
      const favoritesData = JSON.parse(content);

      for (const fav of favoritesData) {
        const existing = await this.db
          .select()
          .from(favorites)
          .where(eq(favorites.songId, fav.songId))
          .get();

        if (!existing) {
          await this.db.insert(favorites).values({
            ...fav,
            favoritedAt: new Date(fav.favoritedAt),
            syncedAt: new Date(fav.syncedAt),
          });
        }
      }

      console.log(`Imported ${favoritesData.length} favorites`);
    } catch (error) {
      console.log('No favorites file found');
    }
  }

  /**
   * Exports playback history to sync folder
   */
  async exportHistory() {
    const allHistory = await this.db.select().from(playbackHistory).all();

    const historyFile = path.join(this.config.metadataDir, 'history', `${this.config.deviceId}.json`);

    const historyData = allHistory.map((record) => ({
      ...record,
      playedAt: record.playedAt?.toISOString(),
      syncedAt: new Date().toISOString(),
    }));

    await fs.promises.writeFile(historyFile, JSON.stringify(historyData, null, 2));
    console.log(`Exported ${allHistory.length} history records`);
  }

  /**
   * Imports playback history from all devices
   */
  async importHistory() {
    const historyDir = path.join(this.config.metadataDir, 'history');
    const files = await fs.promises.readdir(historyDir);

    let imported = 0;

    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      if (file === `${this.config.deviceId}.json`) continue; // Skip own history

      const filePath = path.join(historyDir, file);
      const content = await fs.promises.readFile(filePath, 'utf-8');
      const historyData = JSON.parse(content);

      for (const record of historyData) {
        const existing = await this.db
          .select()
          .from(playbackHistory)
          .where(eq(playbackHistory.id, record.id))
          .get();

        if (!existing) {
          await this.db.insert(playbackHistory).values({
            ...record,
            playedAt: new Date(record.playedAt),
            syncedAt: new Date(record.syncedAt),
          });
          imported++;
        }
      }
    }

    console.log(`Imported ${imported} history records from other devices`);
  }

  /**
   * Performs a full sync - export then import
   */
  async fullSync() {
    console.log('Starting full sync...');

    await this.registerDevice();

    // Export local data
    await this.exportPlaylists();
    await this.exportFavorites();
    await this.exportHistory();

    // Import from other devices
    await this.importPlaylists();
    await this.importFavorites();
    await this.importHistory();

    console.log('Full sync complete');
  }

  /**
   * Gets sync status
   */
  async getSyncStatus(): Promise<SyncStatus> {
    // In a real implementation, you'd check Syncthing API
    // For now, we'll return a basic status
    return {
      lastSync: new Date(),
      pendingChanges: 0,
      isConnected: true,
    };
  }
}

// Helper function to generate device ID based on platform
export function generateDeviceId(platform: 'mac' | 'android'): string {
  return `${platform}-${generateId().substring(0, 10)}`;
}

// Import eq from drizzle-orm
import { eq } from '@vibba/db';
