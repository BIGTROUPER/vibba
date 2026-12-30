import { type Database, downloads, eq, songs } from '@vibba/db';
import ytdlpDefault from 'yt-dlp-exec';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import * as https from 'https';
import { execFileSync, spawn } from 'child_process';
import { generateId } from './utils';
import { EventEmitter } from 'events';

/**
 * In production Electron builds, binaries are packed inside app.asar
 * and cannot be executed. asarUnpack extracts them to app.asar.unpacked/.
 * This helper rewrites the path so we reference the unpacked copy.
 */
function fixAsarPath(p: string): string {
  if (p.includes('app.asar') && !p.includes('app.asar.unpacked')) {
    return p.replace('app.asar', 'app.asar.unpacked');
  }
  return p;
}

function isExecutableFile(filePath: string): boolean {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return false;
    fs.accessSync(filePath, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves a working ffmpeg binary across dev, ASAR-unpacked production,
 * Homebrew (Apple Silicon / Intel), and system PATH.
 */
export function resolveFfmpegBinary(): string | null {
  const candidates: string[] = [];

  if (ffmpegPath) {
    candidates.push(fixAsarPath(ffmpegPath));
    candidates.push(ffmpegPath);
  }

  // Packaged Electron unpacked fallbacks
  if ((process as any).resourcesPath) {
    const res = (process as any).resourcesPath;
    candidates.push(
      path.join(res, 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', 'ffmpeg'),
      path.join(res, 'app.asar.unpacked', 'node_modules', '@vibba', 'core', 'node_modules', 'ffmpeg-static', 'ffmpeg')
    );
  }

  // System / Homebrew fallbacks
  candidates.push('/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg');

  try {
    const whichPath = execFileSync('which', ['ffmpeg'], { encoding: 'utf8', timeout: 2000 }).trim();
    if (whichPath) candidates.push(whichPath);
  } catch {
    // ignore
  }

  for (const candidate of candidates) {
    if (candidate && isExecutableFile(candidate)) {
      // Verify the binary matches the host architecture and actually executes
      try {
        execFileSync(candidate, ['-version'], { stdio: 'ignore', timeout: 3000 });
        return candidate;
      } catch {
        // e.g. ENOEXEC on wrong arch or Gatekeeper/missing dylib -> keep searching
      }
    }
  }

  return null;
}

/**
 * Resolves the freshest yt-dlp binary across app bin/, ASAR-unpacked resources,
 * and yt-dlp-exec's bundled copy.
 */
export function resolveYtdlpBinary(): string {
  const candidates: string[] = [];

  if ((process as any).resourcesPath) {
    const res = (process as any).resourcesPath;
    candidates.push(
      path.join(res, 'app.asar.unpacked', 'bin', 'yt-dlp'),
      path.join(res, 'bin', 'yt-dlp'),
      path.join(res, 'app.asar.unpacked', 'node_modules', '@vibba', 'core', 'node_modules', 'yt-dlp-exec', 'bin', 'yt-dlp'),
      path.join(res, 'app.asar.unpacked', 'node_modules', 'yt-dlp-exec', 'bin', 'yt-dlp')
    );
  }

  // Dev workspace paths
  candidates.push(
    path.resolve(__dirname, '../../../apps/mac-player/bin/yt-dlp'),
    path.resolve(process.cwd(), 'bin/yt-dlp'),
    path.resolve(process.cwd(), 'apps/mac-player/bin/yt-dlp')
  );

  try {
    const pkgPath = (ytdlpDefault as any).create
      ? require('yt-dlp-exec/src/constants').YOUTUBE_DL_PATH
      : '';
    if (pkgPath) {
      candidates.push(fixAsarPath(pkgPath), pkgPath);
    }
  } catch {
    // ignore
  }

  candidates.push('/opt/homebrew/bin/yt-dlp', '/usr/local/bin/yt-dlp');

  for (const candidate of candidates) {
    if (candidate && isExecutableFile(candidate)) {
      return candidate;
    }
  }

  return '';
}

/**
 * Resolves a working JavaScript runtime (deno, node, or bun) for yt-dlp's
 * YouTube EJS player extraction. Without this, YouTube frequently returns 403.
 */
export function resolveJsRuntimeFlag(): string | undefined {
  const checkCmd = (bin: string, prefix: string): string | undefined => {
    if (!isExecutableFile(bin)) return undefined;
    return `${prefix}:${bin}`;
  };

  // 1. Check PATH for deno, node, bun
  for (const [cmd, prefix] of [
    ['deno', 'deno'],
    ['node', 'node'],
    ['bun', 'bun'],
  ] as const) {
    try {
      const found = execFileSync('which', [cmd], { encoding: 'utf8', timeout: 1500 }).trim();
      if (found && isExecutableFile(found)) return `${prefix}:${found}`;
    } catch {
      // continue
    }
  }

  // 2. Common macOS Homebrew / system paths (Electron GUI apps often lack shell PATH)
  for (const candidate of [
    '/opt/homebrew/bin/deno',
    '/usr/local/bin/deno',
    '/opt/homebrew/bin/node',
    '/usr/local/bin/node',
    '/opt/homebrew/bin/bun',
  ]) {
    const prefix = path.basename(candidate);
    const flag = checkCmd(candidate, prefix);
    if (flag) return flag;
  }

  // 3. nvm installed node versions
  const nvmDir = path.join(os.homedir(), '.nvm', 'versions', 'node');
  try {
    if (fs.existsSync(nvmDir)) {
      const versions = fs.readdirSync(nvmDir).sort().reverse();
      for (const ver of versions) {
        const nodeBin = path.join(nvmDir, ver, 'bin', 'node');
        const flag = checkCmd(nodeBin, 'node');
        if (flag) return flag;
      }
    }
  } catch {
    // ignore
  }

  return undefined;
}

const resolvedFfmpegPath = resolveFfmpegBinary();
if (resolvedFfmpegPath) {
  ffmpeg.setFfmpegPath(resolvedFfmpegPath);
  console.log('[Downloader] Using ffmpeg:', resolvedFfmpegPath);
} else {
  console.warn('[Downloader] No working ffmpeg binary found at startup; will re-check on demand.');
}

const ytdlpBinPath = resolveYtdlpBinary();
if (ytdlpBinPath) {
  console.log('[Downloader] Using yt-dlp:', ytdlpBinPath);
}

const ytdlp = ytdlpBinPath
  ? (ytdlpDefault as any).create(ytdlpBinPath)
  : ytdlpDefault;

export interface MasterExportMetadata {
  title?: string;
  artist?: string;
  album?: string;
  genre?: string;
  producer?: string;
  isrc?: string;
  copyright?: string;
  bpm?: number;
  musicalKey?: string;
  coverArtPath?: string | null;
}

export function transcodeMasterAudio(
  wavPath: string,
  outPath: string,
  options: {
    format: 'mp3' | 'flac' | 'wav';
    sampleRate?: 44100 | 48000;
    bitDepth?: 16 | 24;
    metadata?: MasterExportMetadata;
  }
): Promise<void> {
  const ffmpegBin = resolvedFfmpegPath || resolveFfmpegBinary();
  if (!ffmpegBin) {
    return Promise.reject(new Error('FFmpeg binary not found or not executable on this machine.'));
  }

  const args: string[] = ['-y', '-i', wavPath];
  const cover = options.metadata?.coverArtPath;
  const attachCover =
    Boolean(cover) &&
    (options.format === 'mp3' || options.format === 'flac') &&
    fs.existsSync(cover!);

  if (attachCover && cover) {
    args.push('-i', cover, '-map', '0:a', '-map', '1:v', '-c:v', 'copy', '-disposition:v:0', 'attached_pic');
  } else {
    args.push('-map', '0:a');
  }

  const sr = String(options.sampleRate || 48000);
  if (options.format === 'mp3') {
    args.push('-c:a', 'libmp3lame', '-b:a', '320k', '-ar', sr, '-id3v2_version', '3');
  } else if (options.format === 'flac') {
    args.push('-c:a', 'flac', '-sample_fmt', options.bitDepth === 16 ? 's16' : 's32', '-ar', sr);
  } else {
    const codec = options.bitDepth === 16 ? 'pcm_s16le' : 'pcm_s24le';
    args.push('-c:a', codec, '-ar', sr);
  }

  const m = options.metadata;
  if (m) {
    if (m.title) args.push('-metadata', `title=${m.title}`);
    if (m.artist) args.push('-metadata', `artist=${m.artist}`);
    if (m.album) args.push('-metadata', `album=${m.album}`);
    if (m.genre) args.push('-metadata', `genre=${m.genre}`);
    if (m.producer) args.push('-metadata', `composer=${m.producer}`);
    if (m.copyright) args.push('-metadata', `copyright=${m.copyright}`);
    if (m.isrc) args.push('-metadata', `ISRC=${m.isrc}`);
    if (m.bpm) args.push('-metadata', `TBPM=${m.bpm}`);
    if (m.musicalKey) args.push('-metadata', `TKEY=${m.musicalKey}`);
  }

  args.push(outPath);

  return new Promise<void>((resolve, reject) => {
    const proc = spawn(ffmpegBin, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let errText = '';
    proc.stderr?.on('data', (d: Buffer) => {
      errText += String(d);
    });
    proc.on('error', (err: Error) => reject(err));
    proc.on('close', (code: number | null) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg exited with code ${code}: ${errText.slice(-300)}`));
    });
  });
}

export function transcodeWavToMp3(wavPath: string, mp3Path: string): Promise<void> {
  return transcodeMasterAudio(wavPath, mp3Path, { format: 'mp3', sampleRate: 48000 });
}

export interface YouTubeItem {
  id: string;
  title: string;
  artist: string;
  album?: string;
  year?: number;
  genre?: string;
  duration: number;
  thumbnailUrl: string;
  url: string;
}

export class YouTubeDownloader extends EventEmitter {
  private db: Database;

  constructor(db: Database) {
    super();
    this.db = db;
  }

  private buildBaseYtdlpFlags(): Record<string, any> {
    const flags: Record<string, any> = {
      noCheckCertificate: true,
      noWarnings: true,
    };

    const jsRuntime = resolveJsRuntimeFlag();
    if (jsRuntime) {
      flags.jsRuntimes = jsRuntime;
    }

    const ffmpegBin = resolvedFfmpegPath || resolveFfmpegBinary();
    if (ffmpegBin) {
      flags.ffmpegLocation = path.dirname(ffmpegBin);
    }

    return flags;
  }

  /**
   * Fetches metadata for a YouTube playlist or single video
   */
  async fetchPlaylist(url: string): Promise<YouTubeItem[]> {
    console.log(`Fetching playlist metadata for: ${url}`);

    try {
      const output = await ytdlp(url, {
        ...this.buildBaseYtdlpFlags(),
        dumpSingleJson: true,
        flatPlaylist: true,
      });

      const entries = (output as any).entries || [output];

      console.log(`Fetched ${entries.length} items. First item thumbnail:`, entries[0]?.thumbnail || entries[0]?.thumbnails?.[0]?.url);

      return entries.map((entry: any) => ({
        id: entry.id,
        title: entry.title,
        artist: entry.uploader || entry.artist || 'Unknown Artist',
        album: entry.album || undefined,
        year: entry.release_year || (entry.upload_date ? parseInt(entry.upload_date.substring(0, 4)) : undefined),
        genre: entry.genre || (entry.categories && entry.categories.length > 0 ? entry.categories[0] : undefined),
        duration: entry.duration || 0,
        thumbnailUrl: entry.thumbnail || (entry.thumbnails && entry.thumbnails.length > 0 ? entry.thumbnails[0].url : ''),
        url: entry.url || (entry.id ? `https://www.youtube.com/watch?v=${entry.id}` : url),
      }));
    } catch (error) {
      console.error('Failed to fetch playlist:', error);
      throw new Error(`Failed to fetch YouTube metadata: ${(error as Error).message}`);
    }
  }

  /**
   * Starts the download and conversion process for an item
   */
  async startDownload(item: YouTubeItem, musicDir: string, format: 'mp3' | 'wav' = 'mp3') {
    const downloadId = generateId();

    await this.db.insert(downloads).values({
      id: downloadId,
      sourceUrl: item.url,
      title: item.title,
      status: 'queued',
      progress: 0,
      thumbnailUrl: item.thumbnailUrl,
      duration: item.duration,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Start processing in background (wrapped in try/catch)
    this.processDownload(downloadId, item, musicDir, format).catch(err => {
      console.error(`Unhandled error in processDownload for ${downloadId}:`, err);
    });

    return downloadId;
  }

  /**
   * Retries a failed download record
   */
  async retryDownload(downloadId: string, musicDir: string, format: 'mp3' | 'wav' = 'mp3') {
    const existing = await this.db.select().from(downloads).where(eq(downloads.id, downloadId)).get();
    if (!existing) {
      throw new Error('Download record not found');
    }

    await this.db.update(downloads)
      .set({ status: 'queued', progress: 0, error: null, updatedAt: new Date() })
      .where(eq(downloads.id, downloadId));

    const item: YouTubeItem = {
      id: downloadId,
      title: existing.title,
      artist: 'Unknown Artist',
      duration: existing.duration || 0,
      thumbnailUrl: existing.thumbnailUrl || '',
      url: existing.sourceUrl,
    };

    this.processDownload(downloadId, item, musicDir, format).catch(err => {
      console.error(`Unhandled error in retryDownload for ${downloadId}:`, err);
    });

    return downloadId;
  }

  /**
   * Finds the actual downloaded temp file (since %(ext)s resolves to webm/m4a/opus/etc.)
   */
  private async findDownloadedTempFile(musicDir: string, downloadId: string): Promise<string | null> {
    const files = await fs.promises.readdir(musicDir);
    const prefix = `${downloadId}.`;
    const match = files.find(
      (f) => f.startsWith(prefix) && !f.endsWith('.part') && !f.endsWith('.ytdl')
    );
    return match ? path.join(musicDir, match) : null;
  }

  private async cleanupTempFiles(musicDir: string, downloadId: string) {
    try {
      const files = await fs.promises.readdir(musicDir);
      const prefix = `${downloadId}.`;
      for (const f of files) {
        if (f.startsWith(prefix)) {
          await fs.promises.unlink(path.join(musicDir, f)).catch(() => {});
        }
      }
    } catch {
      // ignore cleanup errors
    }
  }

  /**
   * Internal processing logic: Download -> Convert -> Index
   */
  private async processDownload(downloadId: string, item: YouTubeItem, musicDir: string, format: 'mp3' | 'wav') {
    try {
      const ffmpegBin = resolvedFfmpegPath || resolveFfmpegBinary();
      if (!ffmpegBin) {
        throw new Error('FFmpeg binary not found or not executable on this machine.');
      }
      ffmpeg.setFfmpegPath(ffmpegBin);

      await this.db.update(downloads)
        .set({ status: 'processing', error: null, updatedAt: new Date() })
        .where(eq(downloads.id, downloadId));

      // Ensure music directory exists
      if (!fs.existsSync(musicDir)) {
        await fs.promises.mkdir(musicDir, { recursive: true });
      }

      // Create a sensible filename
      const safeTitle = (item.title || downloadId).replace(/[/\\?%*:|"<>]/g, '-').trim().substring(0, 100) || downloadId;
      const tempTemplate = path.join(musicDir, `${downloadId}.%(ext)s`);
      const finalFile = path.join(musicDir, `${safeTitle}.${format}`);

      console.log(`Downloading ${item.title} using template ${tempTemplate}`);

      // 1. Download audio stream with container extension intact and JS runtime enabled
      await ytdlp(item.url, {
        ...this.buildBaseYtdlpFlags(),
        format: 'bestaudio/best',
        output: tempTemplate,
        noPart: true,
        forceOverwrites: true,
      });

      const downloadedTempFile = await this.findDownloadedTempFile(musicDir, downloadId);
      if (!downloadedTempFile) {
        throw new Error(`yt-dlp completed but temp audio file was not found in ${musicDir}`);
      }

      console.log(`Converting ${downloadedTempFile} to ${finalFile}`);

      // 2. Convert using ffmpeg
      await new Promise<void>((resolve, reject) => {
        const command = ffmpeg(downloadedTempFile)
          .toFormat(format);

        if (format === 'mp3') {
          command.audioBitrate('320k');
        }

        command
          .on('progress', (progress) => {
            const rawPercent = typeof progress.percent === 'number' && Number.isFinite(progress.percent)
              ? progress.percent
              : 0;
            const percent = Math.max(0, Math.min(99, Math.round(rawPercent)));
            this.db.update(downloads)
              .set({ progress: percent, updatedAt: new Date() })
              .where(eq(downloads.id, downloadId))
              .then(() => {
                this.emit('progress', { id: downloadId, progress: percent });
              })
              .catch(err => console.error('Error updating progress in DB:', err));
          })
          .on('end', () => {
            console.log(`Conversion complete: ${finalFile}`);
            resolve();
          })
          .on('error', (err) => {
            console.error(`FFmpeg error for ${item.title}:`, err);
            reject(err);
          })
          .save(finalFile);
      });

      // 3. Download Thumbnail locally (best-effort)
      let localThumbnailPath: string | undefined = undefined;
      if (item.thumbnailUrl && item.thumbnailUrl.startsWith('http')) {
        try {
          const thumbFilename = `${safeTitle}.jpg`;
          const thumbPath = path.join(musicDir, thumbFilename);
          console.log(`Downloading thumbnail for ${item.title} to ${thumbPath}`);
          await this.downloadThumbnail(item.thumbnailUrl, thumbPath);
          localThumbnailPath = thumbPath;
        } catch (thumbErr) {
          console.error(`Failed to download thumbnail for ${item.title}:`, thumbErr);
          localThumbnailPath = undefined;
        }
      }

      // 4. Update status in downloads table
      await this.db.update(downloads)
        .set({
          status: 'done',
          progress: 100,
          filePath: finalFile,
          thumbnailUrl: localThumbnailPath,
          error: null,
          updatedAt: new Date(),
        })
        .where(eq(downloads.id, downloadId));

      // 5. Upsert in songs table so re-downloads don't fail with UNIQUE constraint failed: songs.file_path
      const existingSong = await this.db.select().from(songs).where(eq(songs.filePath, finalFile)).get();
      let songId: string;
      const stat = await fs.promises.stat(finalFile).catch(() => null);

      if (existingSong) {
        songId = existingSong.id;
        await this.db.update(songs)
          .set({
            title: item.title,
            artist: item.artist,
            album: item.album,
            year: item.year,
            genre: item.genre,
            duration: item.duration,
            coverArt: localThumbnailPath || existingSong.coverArt,
            fileFormat: format,
            fileSize: stat?.size ?? existingSong.fileSize,
            updatedAt: new Date(),
          })
          .where(eq(songs.id, existingSong.id));
      } else {
        songId = generateId();
        await this.db.insert(songs).values({
          id: songId,
          title: item.title,
          artist: item.artist,
          album: item.album,
          year: item.year,
          genre: item.genre,
          filePath: finalFile,
          fileSize: stat?.size,
          duration: item.duration,
          coverArt: localThumbnailPath,
          fileFormat: format,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }

      console.log(`Added download to library: ${item.title} (${songId})`);
      this.emit('completed', { id: downloadId, songId });
    } catch (error) {
      console.error(`Download/Conversion failed for ${item.title}:`, error);

      await this.db.update(downloads)
        .set({
          status: 'failed',
          error: (error as Error).message,
          updatedAt: new Date(),
        })
        .where(eq(downloads.id, downloadId));

      this.emit('error', { id: downloadId, error: (error as Error).message });
    } finally {
      await this.cleanupTempFiles(musicDir, downloadId);
    }
  }

  /**
   * Helper to download a thumbnail file
   */
  private downloadThumbnail(url: string, dest: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const file = fs.createWriteStream(dest);
      https.get(url, (response) => {
        if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          file.close();
          this.downloadThumbnail(response.headers.location, dest).then(resolve).catch(reject);
          return;
        }
        if (response.statusCode !== 200) {
          file.close();
          fs.unlink(dest, () => reject(new Error(`Failed to download thumbnail: ${response.statusCode}`)));
          return;
        }
        response.pipe(file);
        file.on('finish', () => {
          file.close();
          resolve();
        });
      }).on('error', (err) => {
        file.close();
        fs.unlink(dest, () => reject(err));
      });
    });
  }

  /**
   * Returns all downloads, sorted by newest
   */
  async getAllDownloads() {
    const list = await this.db.select().from(downloads).all();
    return list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /**
   * Clears completed/failed downloads from history
   */
  async clearHistory() {
    // Future implementation if UI needs it
  }
}
