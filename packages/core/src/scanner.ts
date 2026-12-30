import { type InsertSong } from '@vibba/db';
import * as fs from 'fs';
import * as path from 'path';
import { generateId } from './utils';

// Dynamic import for ESM module - using eval to prevent TS from transforming it
let parseFile: any;
async function loadMusicMetadata() {
  if (!parseFile) {
    // Use eval to prevent TypeScript from converting import() to require()
    const dynamicImport = new Function('modulePath', 'return import(modulePath)');
    const mm = await dynamicImport('music-metadata');
    parseFile = mm.parseFile;
  }
  return parseFile;
}

const SUPPORTED_FORMATS = ['.mp3', '.flac', '.m4a', '.wav', '.ogg', '.opus', '.aac'];

export interface ScannerOptions {
  directory: string;
  recursive?: boolean;
  onProgress?: (current: number, total: number, file: string) => void;
  onError?: (error: Error, file: string) => void;
}

export interface ScannedSong extends InsertSong {
  // All fields from InsertSong plus any scanner-specific info
}

/**
 * Scans a directory for music files and extracts metadata
 */
export async function scanMusicDirectory(options: ScannerOptions): Promise<ScannedSong[]> {
  const { directory, recursive = true, onProgress, onError } = options;

  const files = await findMusicFiles(directory, recursive);
  const songs: ScannedSong[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];

    onProgress?.(i + 1, files.length, file);

    try {
      const song = await extractMetadata(file);
      songs.push(song);
    } catch (error) {
      onError?.(error as Error, file);
    }
  }

  return songs;
}

/**
 * Recursively finds all music files in a directory
 */
/**
 * Recursively finds all music files in a directory
 */
export async function findMusicFiles(directory: string, recursive: boolean): Promise<string[]> {
  const musicFiles: string[] = [];

  const IGNORED_DIRS = new Set(['Release Packs', 'Stems', 'node_modules', '.git']);

  async function scan(dir: string) {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory() && recursive) {
        if (entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name)) continue;
        await scan(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (SUPPORTED_FORMATS.includes(ext)) {
          musicFiles.push(fullPath);
        }
      }
    }
  }

  await scan(directory);
  return musicFiles;
}

/**
 * Extracts metadata from a music file
 */
export async function extractMetadata(filePath: string): Promise<ScannedSong> {
  const parse = await loadMusicMetadata();
  const metadata = await parse(filePath);
  const stats = await fs.promises.stat(filePath);

  const format = metadata.format;
  const common = metadata.common;

  // Extract cover art as base64 if available
  let coverArt: string | undefined;
  if (common.picture && common.picture.length > 0) {
    const picture = common.picture[0];
    coverArt = `data:${picture.format};base64,${Buffer.from(picture.data).toString('base64')}`;
  }

  return {
    id: generateId(),
    title: common.title || path.basename(filePath, path.extname(filePath)),
    artist: common.artist,
    album: common.album,
    albumArtist: common.albumartist,
    genre: common.genre?.[0],
    year: common.year,
    duration: format.duration,
    trackNumber: common.track.no || undefined,
    discNumber: common.disk.no || undefined,
    filePath,
    fileSize: stats.size,
    fileFormat: format.container || path.extname(filePath).slice(1),
    bitrate: format.bitrate,
    sampleRate: format.sampleRate,
    coverArt,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastScannedAt: new Date(),
  };
}

/**
 * Checks if a file has been modified since last scan
 */
export async function hasFileChanged(filePath: string, lastScannedAt: Date): Promise<boolean> {
  try {
    const stats = await fs.promises.stat(filePath);
    return stats.mtime > lastScannedAt;
  } catch {
    // File doesn't exist anymore
    return true;
  }
}

/**
 * Validates if a file still exists
 */
export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.promises.access(filePath);
    return true;
  } catch {
    return false;
  }
}
