import { type Database, downloads, eq, songs } from '@vibba/db';
import ytdlp from 'yt-dlp-exec';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import * as path from 'path';
import * as fs from 'fs';
import * as https from 'https';
import { generateId } from './utils';
import { EventEmitter } from 'events';

// Set ffmpeg path
if (ffmpegPath) {
  ffmpeg.setFfmpegPath(ffmpegPath);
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

  /**
   * Fetches metadata for a YouTube playlist or single video
   */
  async fetchPlaylist(url: string): Promise<YouTubeItem[]> {
    console.log(`Fetching playlist metadata for: ${url}`);
    
    try {
      const output = await ytdlp(url, {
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
   * Internal processing logic: Download -> Convert -> Index
   */
  private async processDownload(downloadId: string, item: YouTubeItem, musicDir: string, format: 'mp3' | 'wav') {

    try {
      await this.db.update(downloads)
        .set({ status: 'processing', updatedAt: new Date() })
        .where(eq(downloads.id, downloadId));

      // Ensure music directory exists
      if (!fs.existsSync(musicDir)) {
        await fs.promises.mkdir(musicDir, { recursive: true });
      }

      // Create a sensible filename
      const safeTitle = item.title.replace(/[/\\?%*:|"<>]/g, '-').substring(0, 100);
      const tempFile = path.join(musicDir, `${downloadId}.tmp`);
      const finalFile = path.join(musicDir, `${safeTitle}.${format}`);


      console.log(`Downloading ${item.title} to ${tempFile}`);

      // 1. Download audio stream
      // We use --extract-audio and --audio-format wav if we wanted yt-dlp to do it,
      // but the user specified using ffmpeg locally, so we'll download bestaudio and convert.
      await ytdlp(item.url, {
        format: 'bestaudio',
        output: tempFile,
        noCheckCertificate: true,
      });


      console.log(`Converting ${tempFile} to ${finalFile}`);

      // 2. Convert using ffmpeg
      await new Promise<void>((resolve, reject) => {
        ffmpeg(tempFile)
          .toFormat(format)

          .on('progress', (progress) => {
            const percent = Math.min(99, Math.round(progress.percent || 0));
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

      // 3. Clean up temp file
      if (fs.existsSync(tempFile)) {
        await fs.promises.unlink(tempFile);
      }

      // 4. Download Thumbnail locally
      let localThumbnailPath: string | undefined = undefined;
      try {
        const thumbFilename = `${safeTitle}.jpg`;
        const thumbPath = path.join(musicDir, thumbFilename);
        console.log(`Downloading thumbnail for ${item.title} to ${thumbPath}`);
        await this.downloadThumbnail(item.thumbnailUrl, thumbPath);
        localThumbnailPath = thumbPath;
      } catch (thumbErr) {
        console.error(`Failed to download thumbnail for ${item.title}:`, thumbErr);
        // Fallback to undefined so UI shows icon
        localThumbnailPath = undefined;
      }

      // 5. Update status in downloads table
      await this.db.update(downloads)
        .set({ 
          status: 'done', 
          progress: 100, 
          filePath: finalFile, 
          thumbnailUrl: localThumbnailPath, // Path is now local
          updatedAt: new Date() 
        })
        .where(eq(downloads.id, downloadId));

      // 6. Add to songs table so it's immediately available in the library
      const songId = generateId();
      await this.db.insert(songs).values({
        id: songId,
        title: item.title,
        artist: item.artist,
        album: item.album,
        year: item.year,
        genre: item.genre,
        filePath: finalFile,
        duration: item.duration,
        coverArt: localThumbnailPath, // Local path persisted
        fileFormat: format,
        createdAt: new Date(),

        updatedAt: new Date(),
      });




      console.log(`Added download to library: ${item.title} (${songId})`);
      this.emit('completed', { id: downloadId, songId });

    } catch (error) {
      console.error(`Download/Conversion failed for ${item.title}:`, error);
      
      await this.db.update(downloads)
        .set({ 
          status: 'failed', 
          error: (error as Error).message, 
          updatedAt: new Date() 
        })
        .where(eq(downloads.id, downloadId));
        
      this.emit('error', { id: downloadId, error: (error as Error).message });
    }
  }

  /**
   * Helper to download a thumbnail file
   */
  private downloadThumbnail(url: string, dest: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const file = fs.createWriteStream(dest);
      https.get(url, (response) => {
        if (response.statusCode !== 200) {
          reject(new Error(`Failed to download thumbnail: ${response.statusCode}`));
          return;
        }
        response.pipe(file);
        file.on('finish', () => {
          file.close();
          resolve();
        });
      }).on('error', (err) => {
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
    // We could delete them, but for now we just return
    // Maybe implemented if UI needs it
  }
}
