import { contextBridge, ipcRenderer, webUtils } from 'electron';

export interface VibbaAPI {
  getPathForFile: (file: File) => string;
  selectMusicDirectory: () => Promise<string | null>;
  scanLibrary: () => Promise<{ added: number; updated: number; removed: number }>;
  importFiles: (filePaths: string[]) => Promise<{ imported: number; failed: number }>;
  revealInFinder: (filePath: string) => Promise<void>;
  getSongs: () => Promise<any[]>;
  searchSongs: (query: string) => Promise<any[]>;
  updateSongMeta: (songId: string, updates: { bpm?: number | null; musicalKey?: string | null; isBeat?: boolean }) => Promise<any>;
  getPlaylists: () => Promise<any[]>;
  createPlaylist: (name: string, coverArt?: string | null, kind?: 'general' | 'beats', description?: string | null) => Promise<any>;
  getPlaylist: (playlistId: string) => Promise<any>;
  updatePlaylist: (playlistId: string, updates: { name?: string; coverArt?: string | null; kind?: 'general' | 'beats'; description?: string | null }) => Promise<void>;
  reorderPlaylist: (playlistId: string, songIds: string[]) => Promise<void>;
  addToPlaylist: (playlistId: string, songId: string) => Promise<any>;
  removeFromPlaylist: (playlistId: string, songId: string) => Promise<void>;
  getFavorites: () => Promise<any[]>;
  toggleFavorite: (songId: string) => Promise<boolean>;
  recordPlayback: (songId: string, duration?: number, completed?: boolean) => Promise<any>;
  getHistory: (limit?: number) => Promise<any[]>;
  sync: () => Promise<{ success: boolean }>;
  getConfig: () => Promise<any>;
  onScanProgress: (callback: (data: { current: number; total: number; file: string }) => void) => void;
  // YouTube Downloader
  fetchPlaylist: (url: string) => Promise<any[]>;
  startDownload: (item: any) => Promise<string>;
  retryDownload: (downloadId: string) => Promise<string>;
  getDownloads: () => Promise<any[]>;
  setDownloadFormat: (format: 'mp3' | 'wav') => Promise<boolean>;
  onDownloadProgress: (callback: (data: { id: string; progress: number }) => void) => void;
  onDownloadCompleted: (callback: (data: { id: string; songId: string }) => void) => void;
  onDownloadError: (callback: (data: { id: string; error: string }) => void) => void;
  onLibraryChanged: (callback: () => void) => void;

  // Lyrics Studio & Style Dictionary
  getLyrics: (songId?: string) => Promise<any[]>;
  saveLyric: (input: {
    id?: string;
    title: string;
    content: string;
    lane?: string;
    bpm?: number | null;
    musicalKey?: string | null;
    tags?: string[];
    songId?: string | null;
  }) => Promise<any>;
  attachLyricToSong: (lyricId: string, songId: string | null) => Promise<any>;
  deleteLyric: (lyricId: string) => Promise<void>;
  generateLyrics: (options?: {
    lane?: string;
    structure?: 'hook-verse' | 'full-song' | 'hook-only' | 'verse-only';
    bpm?: number | null;
    musicalKey?: string | null;
    seedWords?: string;
    customTitle?: string;
  }) => Promise<any>;
  suggestLyricsForBeat: (songId: string) => Promise<any>;
  getStyleDictionary: (lane?: string) => Promise<any[]>;
  addStyleDictionaryEntry: (input: {
    category: string;
    lane: string;
    text: string;
    rhymeGroup: string;
    syllables?: number | null;
  }) => Promise<any>;
  toggleStyleDictionaryEntry: (id: string) => Promise<boolean>;
  deleteStyleDictionaryEntry: (id: string) => Promise<void>;
  exportBeatPlaylistSummary: (playlistId: string) => Promise<string>;
  lyricsAiExpand: (payload: {
    mode: 'expand-draft' | 'remix-vault';
    draft?: string;
    title?: string;
    lane?: string;
    bpm?: number | null;
    musicalKey?: string | null;
    provider?: 'local' | 'gemini' | 'openai' | 'ollama';
    apiKey?: string;
    endpointUrl?: string;
  }) => Promise<any>;

  // Offline Multi-Track Recording Studio
  studioListProjects: () => Promise<any[]>;
  studioGetProject: (projectId: string) => Promise<any>;
  studioCreateProject: (options?: {
    title?: string;
    bpm?: number;
    musicalKey?: string;
    template?: 'bigtrouper-stack' | 'blank';
    beatSongId?: string | null;
    lyricsId?: string | null;
  }) => Promise<any>;
  studioUpdateProject: (projectId: string, updates: any) => Promise<any>;
  studioDeleteProject: (projectId: string) => Promise<void>;
  studioAddTrack: (projectId: string, options?: { name?: string; trackType?: 'beat' | 'vocal'; presetName?: string; color?: string }) => Promise<any>;
  studioUpdateTrack: (trackId: string, updates: any) => Promise<any>;
  studioDeleteTrack: (trackId: string) => Promise<void>;
  studioAddClip: (input: {
    projectId: string;
    trackId: string;
    name: string;
    filePath: string;
    startSeconds?: number;
    offsetSeconds?: number;
    durationSeconds: number;
    sourceDurationSeconds?: number;
    peaks?: number[];
    color?: string;
    overwriteOverlap?: boolean;
  }) => Promise<{ clip: any; trackClips: any[] }>;
  studioUpdateClip: (clipId: string, updates: any) => Promise<any>;
  studioDeleteClip: (clipId: string) => Promise<void>;
  studioSplitClip: (clipId: string, splitTimelineSeconds: number) => Promise<any>;
  studioDuplicateClip: (clipId: string) => Promise<any>;
  studioRestoreSnapshot: (projectId: string, snapshot: any) => Promise<any>;
  studioSaveSnapshot: (
    projectId: string,
    label: string,
    kind?: 'auto' | 'manual',
    snapshot?: any
  ) => Promise<{
    id: string;
    projectId: string;
    label: string;
    kind: 'auto' | 'manual';
    trackCount: number;
    clipCount: number;
    createdAt: string | Date;
  }>;
  studioListSnapshots: (
    projectId: string,
    includePayloadLimit?: number
  ) => Promise<
    {
      id: string;
      projectId: string;
      label: string;
      kind: 'auto' | 'manual';
      trackCount: number;
      clipCount: number;
      createdAt: string | Date;
      snapshot?: any;
    }[]
  >;
  studioGetSnapshot: (snapshotId: string) => Promise<any>;
  studioDeleteSnapshot: (snapshotId: string) => Promise<void>;
  studioListPresets: () => Promise<any[]>;
  studioSavePreset: (input: { name: string; description?: string; category?: string; fxChain: any[] }) => Promise<any>;
  studioDeletePreset: (id: string) => Promise<void>;
  studioSaveRecordingWav: (projectId: string, filename: string, wavBytes: Uint8Array) => Promise<{ filePath: string }>;
  studioReadAudioFile: (filePath: string) => Promise<Uint8Array>;
  studioExportClipWav: (filename: string, wavBytes: Uint8Array) => Promise<{ canceled: boolean; filePath: string | null }>;
  studioPickCoverArt: () => Promise<string | null>;
  studioCollectAndSave: (projectId: string) => Promise<{ copiedCount: number; audioDir: string }>;
  studioOpenExportsFolder: (targetPath?: string) => Promise<string>;
  studioImportAudioDialog: () => Promise<string[]>;
  studioBounceMixdown: (payload: {
    projectId: string;
    title: string;
    format: 'mp3' | 'wav' | 'flac';
    wavBytes: Uint8Array;
    sampleRate?: 44100 | 48000;
    bitDepth?: 16 | 24;
    metadata?: any;
    addToLibrary?: boolean;
  }) => Promise<{ filePath: string; exportsDir?: string }>;
  studioEnsureMicPermission: () => Promise<{ granted: boolean; status: string }>;
  studioOpenMicPrivacySettings: () => Promise<boolean>;
  studioExportReleasePack: (payload: {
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
  }) => Promise<{ canceled: boolean; exportDir: string | null; songFilePath?: string; exportsDir?: string }>;

  // App Updates
  getAppVersion: () => Promise<string>;
  checkForUpdates: () => Promise<void>;
  restartAndInstall: () => Promise<void>;
  onUpdateAvailable: (callback: (info: any) => void) => void;
  onUpdateReady: (callback: (info: any) => void) => void;
}

contextBridge.exposeInMainWorld('vibba', {
  getPathForFile: (file: File) => {
    try {
      return webUtils.getPathForFile(file) || (file as any).path || '';
    } catch {
      return (file as any).path || '';
    }
  },
  selectMusicDirectory: () => ipcRenderer.invoke('select-music-directory'),
  scanLibrary: () => ipcRenderer.invoke('scan-library'),
  importFiles: (filePaths: string[]) => ipcRenderer.invoke('import-files', filePaths),
  revealInFinder: (filePath: string) => ipcRenderer.invoke('reveal-in-finder', filePath),
  getSongs: () => ipcRenderer.invoke('get-songs'),
  searchSongs: (query: string) => ipcRenderer.invoke('search-songs', query),
  updateSongMeta: (songId: string, updates: { bpm?: number | null; musicalKey?: string | null; isBeat?: boolean }) =>
    ipcRenderer.invoke('update-song-meta', songId, updates),
  getPlaylists: () => ipcRenderer.invoke('get-playlists'),
  createPlaylist: (name: string, coverArt?: string | null, kind?: 'general' | 'beats', description?: string | null) =>
    ipcRenderer.invoke('create-playlist', name, coverArt, kind, description),
  getPlaylist: (playlistId: string) => ipcRenderer.invoke('get-playlist', playlistId),
  updatePlaylist: (playlistId: string, updates: { name?: string; coverArt?: string | null; kind?: 'general' | 'beats'; description?: string | null }) =>
    ipcRenderer.invoke('update-playlist', playlistId, updates),
  reorderPlaylist: (playlistId: string, songIds: string[]) =>
    ipcRenderer.invoke('reorder-playlist', playlistId, songIds),
  addToPlaylist: (playlistId: string, songId: string) =>
    ipcRenderer.invoke('add-to-playlist', playlistId, songId),
  removeFromPlaylist: (playlistId: string, songId: string) =>
    ipcRenderer.invoke('remove-from-playlist', playlistId, songId),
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
  // YouTube Downloader
  fetchPlaylist: (url: string) => ipcRenderer.invoke('fetch-playlist', url),
  startDownload: (item: any) => ipcRenderer.invoke('start-download', item),
  retryDownload: (downloadId: string) => ipcRenderer.invoke('retry-download', downloadId),
  getDownloads: () => ipcRenderer.invoke('get-downloads'),
  setDownloadFormat: (format: 'mp3' | 'wav') => ipcRenderer.invoke('set-download-format', format),
  onDownloadProgress: (callback: (data: { id: string; progress: number }) => void) => {
    ipcRenderer.on('download-progress', (_, data) => callback(data));
  },
  onDownloadCompleted: (callback: (data: { id: string; songId: string }) => void) => {
    ipcRenderer.on('download-completed', (_, data) => callback(data));
  },
  onDownloadError: (callback: (data: { id: string; error: string }) => void) => {
    ipcRenderer.on('download-error', (_, data) => callback(data));
  },
  onLibraryChanged: (callback: () => void) => {
    ipcRenderer.on('library-changed', () => callback());
  },

  // Lyrics Studio & Style Dictionary
  getLyrics: (songId?: string) => ipcRenderer.invoke('get-lyrics', songId),
  saveLyric: (input) => ipcRenderer.invoke('save-lyric', input),
  attachLyricToSong: (lyricId: string, songId: string | null) =>
    ipcRenderer.invoke('attach-lyric-to-song', lyricId, songId),
  deleteLyric: (lyricId: string) => ipcRenderer.invoke('delete-lyric', lyricId),
  generateLyrics: (options) => ipcRenderer.invoke('generate-lyrics', options),
  suggestLyricsForBeat: (songId: string) => ipcRenderer.invoke('suggest-lyrics-for-beat', songId),
  getStyleDictionary: (lane?: string) => ipcRenderer.invoke('get-style-dictionary', lane),
  addStyleDictionaryEntry: (input) => ipcRenderer.invoke('add-style-dictionary-entry', input),
  toggleStyleDictionaryEntry: (id: string) => ipcRenderer.invoke('toggle-style-dictionary-entry', id),
  deleteStyleDictionaryEntry: (id: string) => ipcRenderer.invoke('delete-style-dictionary-entry', id),
  exportBeatPlaylistSummary: (playlistId: string) =>
    ipcRenderer.invoke('export-beat-playlist-summary', playlistId),
  lyricsAiExpand: (payload) => ipcRenderer.invoke('lyrics-ai-expand', payload),

  // Offline Multi-Track Recording Studio
  studioListProjects: () => ipcRenderer.invoke('studio-list-projects'),
  studioGetProject: (projectId: string) => ipcRenderer.invoke('studio-get-project', projectId),
  studioCreateProject: (options) => ipcRenderer.invoke('studio-create-project', options),
  studioUpdateProject: (projectId: string, updates) => ipcRenderer.invoke('studio-update-project', projectId, updates),
  studioDeleteProject: (projectId: string) => ipcRenderer.invoke('studio-delete-project', projectId),
  studioAddTrack: (projectId: string, options) => ipcRenderer.invoke('studio-add-track', projectId, options),
  studioUpdateTrack: (trackId: string, updates) => ipcRenderer.invoke('studio-update-track', trackId, updates),
  studioDeleteTrack: (trackId: string) => ipcRenderer.invoke('studio-delete-track', trackId),
  studioAddClip: (input) => ipcRenderer.invoke('studio-add-clip', input),
  studioUpdateClip: (clipId: string, updates) => ipcRenderer.invoke('studio-update-clip', clipId, updates),
  studioDeleteClip: (clipId: string) => ipcRenderer.invoke('studio-delete-clip', clipId),
  studioSplitClip: (clipId: string, splitTimelineSeconds: number) => ipcRenderer.invoke('studio-split-clip', clipId, splitTimelineSeconds),
  studioDuplicateClip: (clipId: string) => ipcRenderer.invoke('studio-duplicate-clip', clipId),
  studioRestoreSnapshot: (projectId: string, snapshot: any) =>
    ipcRenderer.invoke('studio-restore-snapshot', projectId, snapshot),
  studioSaveSnapshot: (projectId: string, label: string, kind: 'auto' | 'manual' = 'auto', snapshot?: any) =>
    ipcRenderer.invoke('studio-save-snapshot', projectId, label, kind, snapshot),
  studioListSnapshots: (projectId: string, includePayloadLimit = 0) =>
    ipcRenderer.invoke('studio-list-snapshots', projectId, includePayloadLimit),
  studioGetSnapshot: (snapshotId: string) => ipcRenderer.invoke('studio-get-snapshot', snapshotId),
  studioDeleteSnapshot: (snapshotId: string) => ipcRenderer.invoke('studio-delete-snapshot', snapshotId),
  studioListPresets: () => ipcRenderer.invoke('studio-list-presets'),
  studioSavePreset: (input) => ipcRenderer.invoke('studio-save-preset', input),
  studioDeletePreset: (id: string) => ipcRenderer.invoke('studio-delete-preset', id),
  studioSaveRecordingWav: (projectId: string, filename: string, wavBytes: Uint8Array) =>
    ipcRenderer.invoke('studio-save-recording-wav', projectId, filename, wavBytes),
  studioReadAudioFile: (filePath: string) => ipcRenderer.invoke('studio-read-audio-file', filePath),
  studioExportClipWav: (filename: string, wavBytes: Uint8Array) =>
    ipcRenderer.invoke('studio-export-clip-wav', filename, wavBytes),
  studioPickCoverArt: () => ipcRenderer.invoke('studio-pick-cover-art'),
  studioCollectAndSave: (projectId: string) => ipcRenderer.invoke('studio-collect-and-save', projectId),
  studioOpenExportsFolder: (targetPath?: string) => ipcRenderer.invoke('studio-open-exports-folder', targetPath),
  studioImportAudioDialog: () => ipcRenderer.invoke('studio-import-audio-dialog'),
  studioBounceMixdown: (payload) => ipcRenderer.invoke('studio-bounce-mixdown', payload),
  studioEnsureMicPermission: () => ipcRenderer.invoke('studio-ensure-mic-permission'),
  studioOpenMicPrivacySettings: () => ipcRenderer.invoke('studio-open-mic-privacy-settings'),
  studioExportReleasePack: (payload) => ipcRenderer.invoke('studio-export-release-pack', payload),

  // App Updates
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  restartAndInstall: () => ipcRenderer.invoke('restart-and-update'),
  onUpdateAvailable: (callback: (info: any) => void) => {
    ipcRenderer.on('update-available', (_, info) => callback(info));
  },
  onUpdateReady: (callback: (info: any) => void) => {
    ipcRenderer.on('update-ready', (_, info) => callback(info));
  },
} as VibbaAPI);

declare global {
  interface Window {
    vibba: VibbaAPI;
  }
}
