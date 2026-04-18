import { app, BrowserWindow, ipcMain, dialog, protocol, shell } from 'electron';
import * as path from 'path';
import { autoUpdater } from 'electron-updater';
import { createDatabase, runMigrations } from '@vibba/db';
import { MusicLibrary, PlaylistManager, FavoritesManager, HistoryManager, YouTubeDownloader } from '@vibba/core';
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
let downloader: YouTubeDownloader | null = null;

// Configure autoUpdater
autoUpdater.autoDownload = true; // For this app, let's download in bg and notify when ready
autoUpdater.logger = console;

// Update events
autoUpdater.on('update-available', (info) => {
  mainWindow?.webContents.send('update-available', info);
});

autoUpdater.on('update-downloaded', (info) => {
  mainWindow?.webContents.send('update-ready', info);
});

autoUpdater.on('error', (err) => {
  console.error('Updater error:', err);
});


const APP_DATA_DIR = path.join(os.homedir(), '.vibba');
const DB_PATH = path.join(APP_DATA_DIR, 'vibba.db');
const METADATA_DIR = path.join(APP_DATA_DIR, 'metadata');
const CONFIG_PATH = path.join(APP_DATA_DIR, 'config.json');

interface AppConfig {
  musicDirectory?: string;
  deviceId: string;
  deviceName: string;
  downloadFormat: 'mp3' | 'wav';
}



async function loadOrCreateConfig(): Promise<AppConfig> {
  try {
    const configData = await fs.promises.readFile(CONFIG_PATH, 'utf-8');
    return JSON.parse(configData);
  } catch {
    const config: AppConfig = {
      deviceId: generateDeviceId('mac'),
      deviceName: os.hostname() || 'Mac',
      downloadFormat: 'mp3',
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

  // Initialize downloader
  downloader = new YouTubeDownloader(db.db);

  // Forward downloader events to renderer
  downloader.on('progress', (data) => {
    mainWindow?.webContents.send('download-progress', data);
  });

  downloader.on('completed', (data) => {
    mainWindow?.webContents.send('download-completed', data);
    // Trigger library scan to pick up new song if not already indexed
    // Note: downloader already adds it to the DB, so we just need UI to refresh
    mainWindow?.webContents.send('library-changed');
  });

  downloader.on('error', (data) => {
    mainWindow?.webContents.send('download-error', data);
  });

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

  // Check for updates after window is created - handle offline gracefully
  autoUpdater.checkForUpdatesAndNotify().catch(err => {
    console.log('Initial update check failed (likely offline):', err.message);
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

  try {
    const result = await library.fullScan();
    return result;
  } catch (error) {
    console.error('Full scan failed:', error);
    // Return a valid result structure even on error to prevent frontend crash
    return { added: 0, updated: 0, removed: 0, error: (error as Error).message };
  }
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

      // Check if file is already in the destination
      if (filePath === destPath) {
        // Source is same as destination, just ensure it gets scanned
        imported++;
        continue;
      }

      // Check if file already exists at destination
      if (fs.existsSync(destPath)) {
        console.log(`File already exists: ${fileName}`);
        // We consider this a success for "import" purposes (it's there), so we'll scan it
        imported++;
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

  // Scan if we have files to process (scan will pick up new/changed files)
  if (imported > 0) {
    try {
      await library.incrementalScan();
    } catch (scanError) {
      console.error('Error during post-import scan:', scanError);
    }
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
  console.log(`Reveal in Finder requested for: ${filePath}`);
  shell.showItemInFolder(filePath);
});


// YouTube Downloader Handlers
ipcMain.handle('fetch-playlist', async (_, url: string) => {
  if (!downloader) throw new Error('Downloader not initialized');
  return await downloader.fetchPlaylist(url);
});

ipcMain.handle('start-download', async (_, item: any) => {
  if (!downloader) throw new Error('Downloader not initialized');
  const config = await loadOrCreateConfig();
  const musicDir = config.musicDirectory || path.join(os.homedir(), 'Music', 'Vibba');
  return await downloader.startDownload(item, musicDir, config.downloadFormat);
});


ipcMain.handle('get-downloads', async () => {
  if (!downloader) return [];
  return await downloader.getAllDownloads();
});

ipcMain.handle('set-download-format', async (_, format: 'mp3' | 'wav') => {
  const config = await loadOrCreateConfig();
  config.downloadFormat = format;
  await fs.promises.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2));
  return true;
});



ipcMain.handle('get-app-version', () => app.getVersion());
ipcMain.handle('check-for-updates', () => {
  return autoUpdater.checkForUpdatesAndNotify().catch(err => {
    console.error('Manual update check failed:', err);
    throw err;
  });
});
ipcMain.handle('restart-and-update', () => autoUpdater.quitAndInstall());

console.log('Electron main process ready');
