import { app, BrowserWindow, ipcMain, dialog, protocol, shell } from 'electron';
import * as path from 'path';
import { createDatabase, runMigrations } from '@vibba/db';
import { MusicLibrary, PlaylistManager, FavoritesManager, HistoryManager } from '@vibba/core';
import { SyncthingManager, generateDeviceId } from '@vibba/sync';
import * as os from 'os';
import * as fs from 'fs';

let mainWindow: BrowserWindow | null = null;
let db: ReturnType<typeof createDatabase> | null = null;
let library: MusicLibrary | null = null;
let playlistManager: PlaylistManager | null = null;
let favoritesManager: FavoritesManager | null = null;
let historyManager: HistoryManager | null = null;
let syncManager: SyncthingManager | null = null;

const APP_DATA_DIR = path.join(os.homedir(), '.vibba');
const DB_PATH = path.join(APP_DATA_DIR, 'vibba.db');
const METADATA_DIR = path.join(APP_DATA_DIR, 'metadata');
const CONFIG_PATH = path.join(APP_DATA_DIR, 'config.json');

interface AppConfig {
  musicDirectory?: string;
  deviceId: string;
  deviceName: string;
}

async function loadOrCreateConfig(): Promise<AppConfig> {
  try {
    const configData = await fs.promises.readFile(CONFIG_PATH, 'utf-8');
    return JSON.parse(configData);
  } catch {
    const config: AppConfig = {
      deviceId: generateDeviceId('mac'),
      deviceName: os.hostname() || 'Mac',
    };

    await fs.promises.mkdir(APP_DATA_DIR, { recursive: true });
    await fs.promises.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2));

    return config;
  }
}

async function initializeApp() {
  // Create app data directory
  await fs.promises.mkdir(APP_DATA_DIR, { recursive: true });

  // Load config
  const config = await loadOrCreateConfig();

  // Initialize database
  db = createDatabase({ path: DB_PATH });

  // Run migrations to create tables
  await runMigrations(db);

  // Initialize managers
  playlistManager = new PlaylistManager(db.db);
  favoritesManager = new FavoritesManager(db.db);
  historyManager = new HistoryManager(db.db, config.deviceId);

  // Initialize sync manager
  syncManager = new SyncthingManager(db.db, {
    metadataDir: METADATA_DIR,
    musicDir: config.musicDirectory || path.join(os.homedir(), 'Music'),
    deviceId: config.deviceId,
    deviceName: config.deviceName,
    platform: 'mac',
  });

  await syncManager.initialize();

  // Initialize library if musicDirectory is configured
  if (config.musicDirectory) {
    library = new MusicLibrary({
      db: db.db,
      musicDirectory: config.musicDirectory,
      onProgress: (current, total, file) => {
        mainWindow?.webContents.send('scan-progress', { current, total, file });
      },
    });
    console.log(`Library initialized with directory: ${config.musicDirectory}`);
  }

  console.log('App initialized');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    backgroundColor: '#0a0a0a',
    icon: path.join(__dirname, '../assets/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'hiddenInset',
    title: 'Vibba',
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Register custom protocol privileges
protocol.registerSchemesAsPrivileged([
  { scheme: 'local-audio', privileges: { bypassCSP: true, stream: true, supportFetchAPI: true, secure: true } }
]);

// Register custom protocol for serving local audio files
app.whenReady().then(async () => {
  // Register the local-audio protocol
  protocol.registerFileProtocol('local-audio', (request, callback) => {
    const url = request.url.replace('local-audio://', '');
    const decodedPath = decodeURIComponent(url);
    callback({ path: decodedPath });
  });

  await initializeApp();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (db) db.close();
    app.quit();
  }
});

app.on('before-quit', () => {
  if (db) db.close();
});

// IPC Handlers

ipcMain.handle('select-music-directory', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory'],
    title: 'Select Music Directory',
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const musicDir = result.filePaths[0];

    // Update config
    const config = await loadOrCreateConfig();
    config.musicDirectory = musicDir;
    await fs.promises.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2));

    // Initialize library with new directory
    if (db) {
      library = new MusicLibrary({
        db: db.db,
        musicDirectory: musicDir,
        onProgress: (current, total, file) => {
          mainWindow?.webContents.send('scan-progress', { current, total, file });
        },
      });
    }

    return musicDir;
  }

  return null;
});

ipcMain.handle('scan-library', async () => {
  if (!library) {
    throw new Error('Library not initialized. Please select a music directory first.');
  }

  const result = await library.fullScan();
  return result;
});

ipcMain.handle('import-files', async (_, filePaths: string[]) => {
  if (!library) {
    throw new Error('Library not initialized. Please select a music directory first.');
  }

  const config = await loadOrCreateConfig();
  if (!config.musicDirectory) {
    throw new Error('Music directory not set.');
  }

  let imported = 0;
  let failed = 0;

  // Copy files to music directory
  for (const filePath of filePaths) {
    try {
      const fileName = path.basename(filePath);
      const destPath = path.join(config.musicDirectory, fileName);

      // Check if file already exists
      if (fs.existsSync(destPath)) {
        console.log(`File already exists: ${fileName}`);
        failed++;
        continue;
      }

      // Copy the file
      await fs.promises.copyFile(filePath, destPath);
      imported++;
    } catch (error) {
      console.error(`Failed to import ${filePath}:`, error);
      failed++;
    }
  }

  // Scan the imported files
  if (imported > 0) {
    await library.fullScan();
  }

  return { imported, failed };
});

ipcMain.handle('get-songs', async () => {
  if (!library) return [];
  return await library.getAllSongs();
});

ipcMain.handle('search-songs', async (_, query: string) => {
  if (!library) return [];
  return await library.search(query);
});

ipcMain.handle('get-playlists', async () => {
  if (!playlistManager) return [];
  return await playlistManager.getAllPlaylists();
});

ipcMain.handle('create-playlist', async (_, name: string, coverArt?: string | null) => {
  if (!playlistManager) throw new Error('Playlist manager not initialized');
  return await playlistManager.createPlaylist({ name, coverArt: coverArt || undefined });
});

ipcMain.handle('get-playlist', async (_, playlistId: string) => {
  if (!playlistManager) return null;
  return await playlistManager.getPlaylist(playlistId);
});

ipcMain.handle('update-playlist', async (_, playlistId: string, updates: { name?: string; coverArt?: string | null }) => {
  if (!playlistManager) throw new Error('Playlist manager not initialized');
  const updateData: any = {};
  if (updates.name !== undefined) updateData.name = updates.name;
  if (updates.coverArt !== undefined) updateData.coverArt = updates.coverArt || undefined;
  return await playlistManager.updatePlaylist(playlistId, updateData);
});

ipcMain.handle('reorder-playlist', async (_, playlistId: string, songIds: string[]) => {
  if (!playlistManager) throw new Error('Playlist manager not initialized');
  return await playlistManager.reorderPlaylist(playlistId, songIds);
});

ipcMain.handle('add-to-playlist', async (_, playlistId: string, songId: string) => {
  if (!playlistManager) throw new Error('Playlist manager not initialized');
  return await playlistManager.addSongToPlaylist(playlistId, songId);
});

ipcMain.handle('get-favorites', async () => {
  if (!favoritesManager) return [];
  return await favoritesManager.getAllFavorites();
});

ipcMain.handle('toggle-favorite', async (_, songId: string) => {
  if (!favoritesManager) throw new Error('Favorites manager not initialized');
  return await favoritesManager.toggleFavorite(songId);
});

ipcMain.handle('record-playback', async (_, songId: string, duration?: number, completed?: boolean) => {
  if (!historyManager) throw new Error('History manager not initialized');
  return await historyManager.recordPlayback({ songId, duration, completed });
});

ipcMain.handle('get-history', async (_, limit?: number) => {
  if (!historyManager) return [];
  return await historyManager.getRecentHistory(limit);
});

ipcMain.handle('sync', async () => {
  if (!syncManager) throw new Error('Sync manager not initialized');
  await syncManager.fullSync();
  return { success: true };
});

ipcMain.handle('get-config', async () => {
  return await loadOrCreateConfig();
});

ipcMain.handle('reveal-in-finder', async (_, filePath: string) => {
  shell.showItemInFolder(filePath);
});

console.log('Electron main process ready');
