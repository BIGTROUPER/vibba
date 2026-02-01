import { contextBridge, ipcRenderer } from 'electron';

export interface VibbaAPI {
  selectMusicDirectory: () => Promise<string | null>;
  scanLibrary: () => Promise<{ added: number; updated: number; removed: number }>;
  importFiles: (filePaths: string[]) => Promise<{ imported: number; failed: number }>;
  revealInFinder: (filePath: string) => Promise<void>;
  getSongs: () => Promise<any[]>;
  searchSongs: (query: string) => Promise<any[]>;
  getPlaylists: () => Promise<any[]>;
  createPlaylist: (name: string, coverArt?: string | null) => Promise<any>;
  getPlaylist: (playlistId: string) => Promise<any>;
  updatePlaylist: (playlistId: string, updates: { name?: string; coverArt?: string | null }) => Promise<void>;
  reorderPlaylist: (playlistId: string, songIds: string[]) => Promise<void>;
  addToPlaylist: (playlistId: string, songId: string) => Promise<any>;
  getFavorites: () => Promise<any[]>;
  toggleFavorite: (songId: string) => Promise<boolean>;
  recordPlayback: (songId: string, duration?: number, completed?: boolean) => Promise<any>;
  getHistory: (limit?: number) => Promise<any[]>;
  sync: () => Promise<{ success: boolean }>;
  getConfig: () => Promise<any>;
  onScanProgress: (callback: (data: { current: number; total: number; file: string }) => void) => void;
}

// Expose protected methods to the renderer process
contextBridge.exposeInMainWorld('vibba', {
  selectMusicDirectory: () => ipcRenderer.invoke('select-music-directory'),
  scanLibrary: () => ipcRenderer.invoke('scan-library'),
  importFiles: (filePaths: string[]) => ipcRenderer.invoke('import-files', filePaths),
  revealInFinder: (filePath: string) => ipcRenderer.invoke('reveal-in-finder', filePath),
  getSongs: () => ipcRenderer.invoke('get-songs'),
  searchSongs: (query: string) => ipcRenderer.invoke('search-songs', query),
  getPlaylists: () => ipcRenderer.invoke('get-playlists'),
  createPlaylist: (name: string, coverArt?: string | null) => ipcRenderer.invoke('create-playlist', name, coverArt),
  getPlaylist: (playlistId: string) => ipcRenderer.invoke('get-playlist', playlistId),
  updatePlaylist: (playlistId: string, updates: { name?: string; coverArt?: string | null }) =>
    ipcRenderer.invoke('update-playlist', playlistId, updates),
  reorderPlaylist: (playlistId: string, songIds: string[]) =>
    ipcRenderer.invoke('reorder-playlist', playlistId, songIds),
  addToPlaylist: (playlistId: string, songId: string) =>
    ipcRenderer.invoke('add-to-playlist', playlistId, songId),
  getFavorites: () => ipcRenderer.invoke('get-favorites'),
  toggleFavorite: (songId: string) => ipcRenderer.invoke('toggle-favorite', songId),
  recordPlayback: (songId: string, duration?: number, completed?: boolean) =>
    ipcRenderer.invoke('record-playback', songId, duration, completed),
  getHistory: (limit?: number) => ipcRenderer.invoke('get-history', limit),
  sync: () => ipcRenderer.invoke('sync'),
  getConfig: () => ipcRenderer.invoke('get-config'),
  onScanProgress: (callback: (data: { current: number; total: number; file: string }) => void) => {
    ipcRenderer.on('scan-progress', (_, data) => callback(data));
  },
} as VibbaAPI);

declare global {
  interface Window {
    vibba: VibbaAPI;
  }
}
