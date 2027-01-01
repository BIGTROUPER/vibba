import { app, BrowserWindow, ipcMain, dialog, protocol, shell, Menu, session, systemPreferences } from 'electron';
import * as path from 'path';
import { autoUpdater } from 'electron-updater';
import { createDatabase, runMigrations } from '@vibba/db';
import { MusicLibrary, PlaylistManager, FavoritesManager, HistoryManager, YouTubeDownloader, LyricsManager, StudioManager, transcodeMasterAudio } from '@vibba/core';
import { SyncthingManager, generateDeviceId } from '@vibba/sync';
import * as os from 'os';
import * as fs from 'fs';

// Guard stdout/stderr against EPIPE when parent terminal/CLI pipes close (prevents Electron Uncaught Exception dialog).
const guardBrokenPipe = (stream: NodeJS.WriteStream | undefined) => {
  if (!stream || typeof stream.on !== 'function') return;
  stream.on('error', (err: NodeJS.ErrnoException) => {
    if (err && (err.code === 'EPIPE' || err.code === 'ERR_STREAM_DESTROYED' || err.code === 'ENXIO')) {
      return;
    }
  });
};
guardBrokenPipe(process.stdout);
guardBrokenPipe(process.stderr);

let mainWindow: BrowserWindow | null = null;
let db: ReturnType<typeof createDatabase> | null = null;
let library: MusicLibrary | null = null;
let playlistManager: PlaylistManager | null = null;
let favoritesManager: FavoritesManager | null = null;
let historyManager: HistoryManager | null = null;
let syncManager: SyncthingManager | null = null;
let downloader: YouTubeDownloader | null = null;
let lyricsManager: LyricsManager | null = null;
let studioManager: StudioManager | null = null;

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

async function getBaseMusicDir(): Promise<string> {
  const config = await loadOrCreateConfig();
  return config.musicDirectory || path.join(os.homedir(), 'Music', 'Vibba');
}

async function getStudioExportsDir(): Promise<string> {
  const baseDir = await getBaseMusicDir();
  const exportsDir = path.join(baseDir, 'Studio Exports');
  await fs.promises.mkdir(exportsDir, { recursive: true });
  return exportsDir;
}

function setupAppMenu() {
  const isMac = process.platform === 'darwin';
  const template: any[] = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Open Studio Exports in Finder',
          accelerator: 'CmdOrCtrl+Shift+E',
          click: async () => {
            const exportsDir = await getStudioExportsDir();
            await shell.openPath(exportsDir);
          },
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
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
  lyricsManager = new LyricsManager(db.db);
  await lyricsManager.ensureSeeded();
  studioManager = new StudioManager(db.db);
  await studioManager.ensureSeededPresets();

  // Initialize sync manager
  syncManager = new SyncthingManager(db.db, {
    metadataDir: METADATA_DIR,
    musicDir: config.musicDirectory || path.join(os.homedir(), 'Music'),
    deviceId: config.deviceId,
    deviceName: config.deviceName,
    platform: 'mac',
  });

  await syncManager.initialize();

  // Initialize library (auto-configure default Vibba dir if unset so Studio Exports always scan into Songs)
  const musicDir = config.musicDirectory || path.join(os.homedir(), 'Music', 'Vibba');
  await fs.promises.mkdir(path.join(musicDir, 'Studio Exports'), { recursive: true });
  if (!config.musicDirectory) {
    config.musicDirectory = musicDir;
    await fs.promises.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2));
  }
  library = new MusicLibrary({
    db: db.db,
    musicDirectory: musicDir,
    onProgress: (current, total, file) => {
      mainWindow?.webContents.send('scan-progress', { current, total, file });
    },
  });
  console.log(`Library initialized with directory: ${musicDir}`);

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
  if (!app.isPackaged && process.platform === 'darwin' && app.dock) {
    app.dock.setIcon(path.join(__dirname, '../assets/icon.png'));
  }
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    backgroundColor: '#000000',
    icon: path.join(__dirname, '../assets/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
    titleBarStyle: 'hiddenInset',
    title: 'Vibba',
  });

  // Disable Chromium window-level pinch/page zoom so trackpad pinch & Cmd+/Cmd- control the Studio timeline only
  mainWindow.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow?.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});
  });

  if (process.env.NODE_ENV === 'development') {
    let devRetries = 0;
    mainWindow.webContents.on('did-fail-load', (_event, errorCode) => {
      if (errorCode === -102 && devRetries < 15) {
        devRetries += 1;
        setTimeout(() => {
          mainWindow?.loadURL('http://127.0.0.1:5173').catch(() => {});
        }, 350);
      }
    });
    mainWindow.loadURL('http://127.0.0.1:5173');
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
  // Ensure Chromium / Electron media & microphone requests are always allowed cleanly
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    if (permission === 'media' || permission === 'mediaKeySystem') {
      return true;
    }
    return true;
  });
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === 'media' || permission === 'mediaKeySystem' || (permission as string) === 'audioCapture') {
      callback(true);
      return;
    }
    callback(true);
  });

  // Register the local-audio protocol
  protocol.registerFileProtocol('local-audio', (request, callback) => {
    const url = request.url.replace('local-audio://', '');
    const decodedPath = decodeURIComponent(url);
    callback({ path: decodedPath });
  });

  await initializeApp();
  setupAppMenu();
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

ipcMain.handle('create-playlist', async (_, name: string, coverArt?: string | null, kind?: 'general' | 'beats', description?: string | null) => {
  if (!playlistManager) throw new Error('Playlist manager not initialized');
  return await playlistManager.createPlaylist({
    name,
    coverArt: coverArt || undefined,
    kind: kind || 'general',
    description: description || undefined,
  });
});

ipcMain.handle('get-playlist', async (_, playlistId: string) => {
  if (!playlistManager) return null;
  return await playlistManager.getPlaylist(playlistId);
});

ipcMain.handle('update-playlist', async (_, playlistId: string, updates: { name?: string; coverArt?: string | null; kind?: 'general' | 'beats'; description?: string | null }) => {
  if (!playlistManager) throw new Error('Playlist manager not initialized');
  const updateData: any = {};
  if (updates.name !== undefined) updateData.name = updates.name;
  if (updates.coverArt !== undefined) updateData.coverArt = updates.coverArt || undefined;
  if (updates.kind !== undefined) updateData.kind = updates.kind;
  if (updates.description !== undefined) updateData.description = updates.description || undefined;
  return await playlistManager.updatePlaylist(playlistId, updateData);
});

ipcMain.handle('remove-from-playlist', async (_, playlistId: string, songId: string) => {
  if (!playlistManager) throw new Error('Playlist manager not initialized');
  return await playlistManager.removeSongFromPlaylist(playlistId, songId);
});

ipcMain.handle('update-song-meta', async (_, songId: string, updates: { bpm?: number | null; musicalKey?: string | null; isBeat?: boolean }) => {
  if (!library) throw new Error('Library not initialized');
  return await library.updateSongMeta(songId, updates);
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



ipcMain.handle('retry-download', async (_, downloadId: string) => {
  if (!downloader) throw new Error('Downloader not initialized');
  const config = await loadOrCreateConfig();
  const musicDir = config.musicDirectory || path.join(os.homedir(), 'Music', 'Vibba');
  return await downloader.retryDownload(downloadId, musicDir, config.downloadFormat);
});

// Lyrics Studio & Style Dictionary Handlers
ipcMain.handle('get-lyrics', async (_, songId?: string) => {
  if (!lyricsManager) return [];
  return await lyricsManager.getAllLyrics(songId);
});

ipcMain.handle('save-lyric', async (_, input: any) => {
  if (!lyricsManager) throw new Error('Lyrics manager not initialized');
  return await lyricsManager.saveLyric(input);
});

ipcMain.handle('attach-lyric-to-song', async (_, lyricId: string, songId: string | null) => {
  if (!lyricsManager) throw new Error('Lyrics manager not initialized');
  return await lyricsManager.attachLyricToSong(lyricId, songId);
});

ipcMain.handle('delete-lyric', async (_, lyricId: string) => {
  if (!lyricsManager) throw new Error('Lyrics manager not initialized');
  return await lyricsManager.deleteLyric(lyricId);
});

ipcMain.handle('generate-lyrics', async (_, options?: any) => {
  if (!lyricsManager) throw new Error('Lyrics manager not initialized');
  return await lyricsManager.generateLyrics(options);
});

ipcMain.handle('suggest-lyrics-for-beat', async (_, songId: string) => {
  if (!lyricsManager) throw new Error('Lyrics manager not initialized');
  return await lyricsManager.suggestLyricsForBeat(songId);
});

ipcMain.handle('get-style-dictionary', async (_, lane?: string) => {
  if (!lyricsManager) return [];
  return await lyricsManager.getDictionary(lane);
});

ipcMain.handle('add-style-dictionary-entry', async (_, input: any) => {
  if (!lyricsManager) throw new Error('Lyrics manager not initialized');
  return await lyricsManager.addDictionaryEntry(input);
});

ipcMain.handle('toggle-style-dictionary-entry', async (_, id: string) => {
  if (!lyricsManager) throw new Error('Lyrics manager not initialized');
  return await lyricsManager.toggleDictionaryEntry(id);
});

ipcMain.handle('delete-style-dictionary-entry', async (_, id: string) => {
  if (!lyricsManager) throw new Error('Lyrics manager not initialized');
  return await lyricsManager.deleteDictionaryEntry(id);
});

ipcMain.handle('export-beat-playlist-summary', async (_, playlistId: string) => {
  if (!lyricsManager) throw new Error('Lyrics manager not initialized');
  return await lyricsManager.exportBeatPlaylistSummary(playlistId);
});

ipcMain.handle('lyrics-ai-expand', async (_, payload: {
  mode: 'expand-draft' | 'remix-vault';
  draft?: string;
  title?: string;
  lane?: string;
  bpm?: number | null;
  musicalKey?: string | null;
  provider?: 'local' | 'gemini' | 'openai' | 'ollama';
  apiKey?: string;
  endpointUrl?: string;
}) => {
  if (!lyricsManager) throw new Error('Lyrics manager not initialized');

  const provider = payload.provider || 'local';
  const apiKey = (payload.apiKey || '').trim();
  const baseRes = await lyricsManager.expandDraftOrRemix({
    mode: payload.mode,
    draft: payload.draft,
    title: payload.title,
    lane: payload.lane as any,
    bpm: payload.bpm,
    musicalKey: payload.musicalKey,
  });

  if (provider === 'local' || ((provider === 'gemini' || provider === 'openai') && !apiKey)) {
    return { ...baseRes, providerUsed: 'local-vault' };
  }

  const vaultSample = (await lyricsManager.getAllLyrics()).slice(0, 6).map((l: any) => `${l.title} (${l.lane}):\n${l.content}`).join('\n---\n');
  const systemPrompt = [
    'You are songwriting co-pilot for BIGTROUPER. Write in tight, cold, catchy hip-hop / futurism cadences with clean vowel/slant rhymes and space for 808s.',
    'Keep lines punchy and rhythmic — avoid verbose prose or corny filler. Structure clearly with [INTRO], [HOOK], [VERSE 1], [CHORUS], [VERSE 2], [OUTRO].',
    `Selected Lane: ${payload.lane || 'futurism-war'} | BPM: ${payload.bpm || 126} | Key: ${payload.musicalKey || 'D min'}.`,
    'Topics can weave BIGTROUPER futurism, geopolitics, war, ancient & strategy games (chess, risk, coliseum, go), mind control, AI/tech, aliens, hot wives, kids/bloodline, day-one dawgs, women, sobriety vs vice.',
  ].join('\n');

  const userPrompt = payload.mode === 'remix-vault'
    ? `Remix themes, flows, and motifs from these Vault pieces into ONE brand new cohesive song with original rhymes:\n\n${vaultSample}`
    : `Expand this draft into a complete full-length BIGTROUPER track preserving its core hook/ideas:\n\nTITLE: ${payload.title || 'Untitled'}\nDRAFT:\n${payload.draft || '(no draft lines — invent from selected lane)'}\n\nREFERENCE STYLE FROM VAULT:\n${vaultSample.slice(0, 1800)}`;

  try {
    let aiText = '';
    if (provider === 'gemini') {
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
        }),
      });
      if (!resp.ok) throw new Error(`Gemini HTTP ${resp.status}`);
      const json: any = await resp.json();
      aiText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else if (provider === 'openai') {
      const baseUrl = (payload.endpointUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
      const resp = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.9,
        }),
      });
      if (!resp.ok) throw new Error(`OpenAI HTTP ${resp.status}`);
      const json: any = await resp.json();
      aiText = json?.choices?.[0]?.message?.content || '';
    } else if (provider === 'ollama') {
      const endpoint = (payload.endpointUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
      const resp = await fetch(`${endpoint}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2',
          prompt: `${systemPrompt}\n\n${userPrompt}`,
          stream: false,
        }),
      });
      if (!resp.ok) throw new Error(`Ollama HTTP ${resp.status}`);
      const json: any = await resp.json();
      aiText = json?.response || '';
    }

    if (aiText.trim()) {
      return {
        ...baseRes,
        content: aiText.trim(),
        providerUsed: provider,
      };
    }
    return { ...baseRes, providerUsed: 'local-vault' };
  } catch (err: any) {
    return {
      ...baseRes,
      providerUsed: 'local-vault-fallback',
      aiWarning: err?.message || 'Remote AI unavailable — used local Vault engine',
    };
  }
});

// Offline Multi-Track Recording Studio Handlers
ipcMain.handle('studio-list-projects', async () => {
  if (!studioManager) return [];
  return await studioManager.listProjects();
});

ipcMain.handle('studio-get-project', async (_, projectId: string) => {
  if (!studioManager) return null;
  return await studioManager.getProject(projectId);
});

ipcMain.handle('studio-create-project', async (_, options?: any) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.createProject(options);
});

ipcMain.handle('studio-update-project', async (_, projectId: string, updates: any) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.updateProject(projectId, updates);
});

ipcMain.handle('studio-delete-project', async (_, projectId: string) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.deleteProject(projectId);
});

ipcMain.handle('studio-add-track', async (_, projectId: string, options?: any) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.addTrack(projectId, options);
});

ipcMain.handle('studio-update-track', async (_, trackId: string, updates: any) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.updateTrack(trackId, updates);
});

ipcMain.handle('studio-delete-track', async (_, trackId: string) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.deleteTrack(trackId);
});

ipcMain.handle('studio-add-clip', async (_, input: any) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.addClip(input);
});

ipcMain.handle('studio-update-clip', async (_, clipId: string, updates: any) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.updateClip(clipId, updates);
});

ipcMain.handle('studio-delete-clip', async (_, clipId: string) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.deleteClip(clipId);
});

ipcMain.handle('studio-split-clip', async (_, clipId: string, splitTimelineSeconds: number) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.splitClip(clipId, splitTimelineSeconds);
});

ipcMain.handle('studio-duplicate-clip', async (_, clipId: string) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.duplicateClip(clipId);
});

ipcMain.handle('studio-restore-snapshot', async (_, projectId: string, snapshot: any) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.restoreProjectSnapshot(projectId, snapshot);
});

ipcMain.handle(
  'studio-save-snapshot',
  async (_, projectId: string, label: string, kind: 'auto' | 'manual' = 'auto', snapshot?: any) => {
    if (!studioManager) throw new Error('Studio manager not initialized');
    return await studioManager.saveSnapshot(projectId, label, kind, snapshot);
  }
);

ipcMain.handle('studio-list-snapshots', async (_, projectId: string, includePayloadLimit = 0) => {
  if (!studioManager) return [];
  return await studioManager.listSnapshots(projectId, includePayloadLimit);
});

ipcMain.handle('studio-get-snapshot', async (_, snapshotId: string) => {
  if (!studioManager) return null;
  return await studioManager.getSnapshot(snapshotId);
});

ipcMain.handle('studio-delete-snapshot', async (_, snapshotId: string) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.deleteSnapshot(snapshotId);
});

ipcMain.handle('studio-list-presets', async () => {
  if (!studioManager) return [];
  return await studioManager.listPresets();
});

ipcMain.handle('studio-save-preset', async (_, input: any) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.savePreset(input);
});

ipcMain.handle('studio-delete-preset', async (_, id: string) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.deletePreset(id);
});

ipcMain.handle('studio-save-recording-wav', async (_, projectId: string, filename: string, wavBytes: Uint8Array) => {
  const recordingsDir = path.join(APP_DATA_DIR, 'studio', projectId, 'recordings');
  await fs.promises.mkdir(recordingsDir, { recursive: true });
  const safeName = filename.replace(/[/\\?%*:|"<>]/g, '-');
  const filePath = path.join(recordingsDir, safeName.endsWith('.wav') ? safeName : `${safeName}.wav`);
  await fs.promises.writeFile(filePath, Buffer.from(wavBytes));
  return { filePath };
});

ipcMain.handle('studio-read-audio-file', async (_, filePath: string) => {
  const buf = await fs.promises.readFile(filePath);
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
});

ipcMain.handle('studio-export-clip-wav', async (_, filename: string, wavBytes: Uint8Array) => {
  const exportsDir = await getStudioExportsDir();
  const safeName = (filename || 'region').replace(/[/\\?%*:|"<>]/g, '-').trim() || 'region';
  const defaultName = safeName.endsWith('.wav') ? safeName : `${safeName}.wav`;
  const result = await dialog.showSaveDialog({
    title: 'Export Region as WAV',
    defaultPath: path.join(exportsDir, defaultName),
    filters: [{ name: 'WAV Audio', extensions: ['wav'] }],
  });
  if (result.canceled || !result.filePath) {
    return { canceled: true, filePath: null };
  }
  await fs.promises.writeFile(result.filePath, Buffer.from(wavBytes));
  if (library) {
    await library.incrementalScan().catch((err) => console.error('Post-clip-export scan failed:', err));
    mainWindow?.webContents.send('library-changed');
  }
  shell.showItemInFolder(result.filePath);
  return { canceled: false, filePath: result.filePath };
});

ipcMain.handle('studio-import-audio-dialog', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile', 'multiSelections'],
    title: 'Import Beat or Audio Stem',
    filters: [
      { name: 'Audio Files', extensions: ['wav', 'mp3', 'm4a', 'flac', 'ogg', 'aac', 'opus'] },
    ],
  });
  if (result.canceled) return [];
  return result.filePaths;
});

ipcMain.handle('studio-pick-cover-art', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    title: 'Select Release Cover Artwork (Recommended 3000x3000)',
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('studio-collect-and-save', async (_, projectId: string) => {
  if (!studioManager) throw new Error('Studio manager not initialized');
  return await studioManager.collectAllAndSave(projectId, APP_DATA_DIR);
});

ipcMain.handle('studio-open-exports-folder', async (_, targetPath?: string) => {
  const exportsDir = await getStudioExportsDir();
  if (targetPath && fs.existsSync(targetPath)) {
    const stat = await fs.promises.stat(targetPath);
    if (stat.isDirectory()) {
      await shell.openPath(targetPath);
    } else {
      shell.showItemInFolder(targetPath);
    }
    return targetPath;
  }
  await shell.openPath(exportsDir);
  return exportsDir;
});

ipcMain.handle(
  'studio-bounce-mixdown',
  async (
    _,
    payload: {
      projectId: string;
      title: string;
      format: 'mp3' | 'wav' | 'flac';
      wavBytes: Uint8Array;
      sampleRate?: 44100 | 48000;
      bitDepth?: 16 | 24;
      metadata?: any;
      addToLibrary?: boolean;
    }
  ) => {
    const outDir = await getStudioExportsDir();

    const safeTitle = (payload.title || 'Vibba Mixdown').replace(/[/\\?%*:|"<>]/g, '-').trim() || 'Vibba Mixdown';
    const tempWav = path.join(APP_DATA_DIR, 'studio', `${payload.projectId}-${Date.now()}.tmp.wav`);
    await fs.promises.mkdir(path.dirname(tempWav), { recursive: true });
    await fs.promises.writeFile(tempWav, Buffer.from(payload.wavBytes));

    const finalPath = path.join(outDir, `${safeTitle}.${payload.format}`);

    try {
      if (payload.format === 'wav' && !payload.metadata?.coverArtPath && (!payload.sampleRate || payload.sampleRate === 48000)) {
        await fs.promises.copyFile(tempWav, finalPath);
      } else {
        await transcodeMasterAudio(tempWav, finalPath, {
          format: payload.format,
          sampleRate: payload.sampleRate || 48000,
          bitDepth: payload.bitDepth || 24,
          metadata: payload.metadata,
        });
      }
    } finally {
      await fs.promises.unlink(tempWav).catch(() => {});
    }

    if (payload.addToLibrary !== false && library) {
      await library.incrementalScan().catch((err) => console.error('Post-bounce scan failed:', err));
      mainWindow?.webContents.send('library-changed');
    }

    shell.showItemInFolder(finalPath);
    return { filePath: finalPath, exportsDir: outDir };
  }
);

ipcMain.handle(
  'studio-export-release-pack',
  async (
    _,
    payload: {
      projectId: string;
      title: string;
      masterWavBytes: Uint8Array;
      streamingWavBytes: Uint8Array;
      instrumentalWavBytes?: Uint8Array | null;
      acapellaWavBytes?: Uint8Array | null;
      stems?: { name: string; wavBytes: Uint8Array }[];
      lyricsText?: string | null;
      releaseSheet: Record<string, any>;
      metadata: any;
    }
  ) => {
    const studioExportsDir = await getStudioExportsDir();
    const safeTitle = (payload.title || 'Vibba Release').replace(/[/\\?%*:|"<>]/g, '-').trim() || 'Vibba Release';
    const exportDir = path.join(studioExportsDir, 'Release Packs', `${safeTitle} — Release Pack`);
    const stemsDir = path.join(exportDir, 'Stems');
    await fs.promises.mkdir(stemsDir, { recursive: true });

    const tmpMaster = path.join(APP_DATA_DIR, 'studio', `${payload.projectId}-pack-master-${Date.now()}.wav`);
    const tmpStream = path.join(APP_DATA_DIR, 'studio', `${payload.projectId}-pack-stream-${Date.now()}.wav`);
    await fs.promises.mkdir(path.dirname(tmpMaster), { recursive: true });
    await fs.promises.writeFile(tmpMaster, Buffer.from(payload.masterWavBytes));
    await fs.promises.writeFile(tmpStream, Buffer.from(payload.streamingWavBytes));

    // Also place clean playable release master inside Studio Exports root so it appears directly in Vibba Songs
    const librarySongPath = path.join(studioExportsDir, `${safeTitle} (Release).mp3`);

    try {
      await fs.promises.copyFile(tmpMaster, path.join(exportDir, `01_${safeTitle}_Master_24bit.wav`));
      await fs.promises.copyFile(tmpStream, path.join(exportDir, `02_${safeTitle}_Streaming_-14LUFS.wav`));

      const packMp3Path = path.join(exportDir, `03_${safeTitle}_Streaming_320k.mp3`);
      await transcodeMasterAudio(tmpStream, packMp3Path, {
        format: 'mp3',
        sampleRate: 44100,
        metadata: payload.metadata,
      });
      await fs.promises.copyFile(packMp3Path, librarySongPath);

      await transcodeMasterAudio(tmpMaster, path.join(exportDir, `04_${safeTitle}_Archival_24bit.flac`), {
        format: 'flac',
        sampleRate: payload.metadata?.sampleRate || 48000,
        bitDepth: 24,
        metadata: payload.metadata,
      });

      if (payload.instrumentalWavBytes) {
        await fs.promises.writeFile(
          path.join(exportDir, `05_${safeTitle}_Instrumental.wav`),
          Buffer.from(payload.instrumentalWavBytes)
        );
      }
      if (payload.acapellaWavBytes) {
        await fs.promises.writeFile(
          path.join(exportDir, `06_${safeTitle}_Acapella.wav`),
          Buffer.from(payload.acapellaWavBytes)
        );
      }

      if (payload.stems) {
        for (let i = 0; i < payload.stems.length; i++) {
          const stem = payload.stems[i];
          const safeStem = stem.name.replace(/[/\\?%*:|"<>]/g, '-').trim() || `Track_${i + 1}`;
          await fs.promises.writeFile(
            path.join(stemsDir, `${String(i + 1).padStart(2, '0')}_${safeStem}.wav`),
            Buffer.from(stem.wavBytes)
          );
        }
      }

      if (payload.lyricsText && payload.lyricsText.trim()) {
        await fs.promises.writeFile(
          path.join(exportDir, `07_${safeTitle}_Lyrics.txt`),
          payload.lyricsText,
          'utf8'
        );
        const lines = payload.lyricsText.split('\n').filter((l) => l.trim().length > 0);
        const lrc = lines.map((line, idx) => {
          const sec = idx * 4;
          const m = String(Math.floor(sec / 60)).padStart(2, '0');
          const s = String(sec % 60).padStart(2, '0');
          return `[${m}:${s}.00] ${line}`;
        }).join('\n');
        await fs.promises.writeFile(path.join(exportDir, `07_${safeTitle}_Lyrics.lrc`), lrc, 'utf8');
      }

      await fs.promises.writeFile(
        path.join(exportDir, '08_Release_Sheet.json'),
        JSON.stringify(payload.releaseSheet, null, 2),
        'utf8'
      );

      if (payload.metadata?.coverArtPath && fs.existsSync(payload.metadata.coverArtPath)) {
        const ext = path.extname(payload.metadata.coverArtPath) || '.png';
        await fs.promises.copyFile(payload.metadata.coverArtPath, path.join(exportDir, `Cover_Art${ext}`));
      }
    } finally {
      await fs.promises.unlink(tmpMaster).catch(() => {});
      await fs.promises.unlink(tmpStream).catch(() => {});
    }

    if (library) {
      await library.incrementalScan().catch((err) => console.error('Post-release scan failed:', err));
      mainWindow?.webContents.send('library-changed');
    }

    shell.openPath(exportDir);
    return { canceled: false, exportDir, songFilePath: librarySongPath, exportsDir: studioExportsDir };
  }
);

ipcMain.handle('studio-ensure-mic-permission', async () => {
  if (process.platform !== 'darwin') {
    return { granted: true, status: 'granted' };
  }
  const status = systemPreferences.getMediaAccessStatus('microphone');
  if (status === 'granted') {
    return { granted: true, status };
  }
  if (status === 'not-determined') {
    const granted = await systemPreferences.askForMediaAccess('microphone');
    return { granted, status: granted ? 'granted' : 'denied' };
  }
  return { granted: false, status };
});

ipcMain.handle('studio-open-mic-privacy-settings', async () => {
  if (process.platform === 'darwin') {
    await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone');
  }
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
