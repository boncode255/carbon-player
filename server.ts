import 'dotenv/config';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { CarbonDatabase } from './src/database/sqlite';
import { checkBinary, probeMediaFile } from './src/services/mediaProbe';
import { rescanAllLibraries, scanFolderRecursively } from './src/services/scanner';
import type { EngineCapabilities, MediaType } from './src/types/media';
import {
  SUPPORTED_AUDIO_EXTENSIONS,
  SUPPORTED_SUBTITLE_EXTENSIONS,
  SUPPORTED_VIDEO_EXTENSIONS,
  convertSubtitleToVtt,
  exportPlaylistContent,
  parsePlaylistFile,
} from './src/utils/formatters';

const execFileAsync = promisify(execFile);

const PORT = 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, 'data');
const CACHE_DIR = path.join(DATA_DIR, 'artwork-cache');
const MEDIA_ROOT_DIR = path.join(ROOT_DIR, 'resources', 'media');
const UPLOADS_DIR = path.join(MEDIA_ROOT_DIR, 'Uploads');
const ASSETS_IMAGES_DIR = path.join(ROOT_DIR, 'src', 'assets', 'images');
const DB_PATH = path.join(DATA_DIR, 'carbon-player.sqlite');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function resolveConfinedPath(baseDir: string, unsafeSegment: string): string | null {
  const base = path.resolve(baseDir);
  const candidate = path.resolve(base, path.basename(unsafeSegment));
  if (!candidate.startsWith(base + path.sep)) {
    return null;
  }
  return candidate;
}

function isAllowedScanFolder(folderPath: string): boolean {
  const resolved = path.resolve(folderPath);
  const blockedPrefixes = ['/etc', '/proc', '/sys', '/dev', '/boot', '/root', '/bin', '/sbin', '/usr'];
  return !blockedPrefixes.some((p) => resolved === p || resolved.startsWith(p + path.sep));
}

const MIME_TYPES: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
};

const BROWSER_NATIVE_EXTS = new Set(Object.keys(MIME_TYPES));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const cleanName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}_${cleanName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 * 1024 }, // 2GB cap
});

async function startServer(): Promise<void> {
  const db = new CarbonDatabase(DB_PATH);
  const [hasFfmpeg, hasFfprobe] = await Promise.all([checkBinary('ffmpeg'), checkBinary('ffprobe')]);

  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Health & Engine Capabilities
  app.get('/api/health', (_req, res) => {
    const capabilities: EngineCapabilities = {
      runtime: 'web',
      ffmpeg: hasFfmpeg,
      ffprobe: hasFfprobe,
      mpv: false,
      sqlite: db.checkIntegrity(),
      version: '1.0.0',
      supportedAudioFormats: SUPPORTED_AUDIO_EXTENSIONS.map((e) => e.replace('.', '').toUpperCase()),
      supportedVideoFormats: SUPPORTED_VIDEO_EXTENSIONS.map((e) => e.replace('.', '').toUpperCase()),
    };
    res.json(capabilities);
  });

  // Confined artwork & local generated asset serving
  app.get('/api/artwork/:fileName', (req, res) => {
    const safePath = resolveConfinedPath(CACHE_DIR, req.params.fileName);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).end();
      return;
    }
    res.sendFile(safePath);
  });

  app.get('/api/local-asset/:fileName', (req, res) => {
    const safePath = resolveConfinedPath(ASSETS_IMAGES_DIR, req.params.fileName);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).end();
      return;
    }
    res.sendFile(safePath);
  });

  // Library overview & search
  app.get('/api/library', (req, res) => {
    const typeParam = req.query.type as MediaType | undefined;
    const query = typeof req.query.q === 'string' ? req.query.q : undefined;
    const format = typeof req.query.format === 'string' ? req.query.format : undefined;
    const items = db.listMedia({ type: typeParam, query, format });
    const folders = db.listFolders();
    const history = db.listHistory(25);
    const duplicates = db.findDuplicates();

    res.json({
      items,
      folders,
      history,
      duplicatesCount: duplicates.length,
    });
  });

  app.get('/api/library/duplicates', (_req, res) => {
    res.json({ duplicates: db.findDuplicates() });
  });

  // Folders management
  app.post('/api/library/folders', async (req, res) => {
    const { folderPath, mediaType } = req.body as { folderPath?: string; mediaType?: 'music' | 'video' | 'mixed' };
    if (!folderPath || typeof folderPath !== 'string') {
      res.status(400).json({ error: 'Folder path is required' });
      return;
    }
    const resolved = path.resolve(folderPath.trim());
    if (!isAllowedScanFolder(resolved)) {
      res.status(403).json({ error: 'Scanning system directories is restricted for security.' });
      return;
    }
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      res.status(404).json({ error: `Directory does not exist: ${resolved}` });
      return;
    }
    const folder = db.upsertFolder(resolved, mediaType || 'mixed');
    const summary = await scanFolderRecursively(db, resolved, CACHE_DIR);
    res.json({ folder, summary });
  });

  app.delete('/api/library/folders/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid folder ID' });
      return;
    }
    const ok = db.removeFolder(id, req.query.removeItems !== 'false');
    res.json({ removed: ok });
  });

  app.post('/api/library/rescan', async (_req, res) => {
    const summary = await rescanAllLibraries(db, CACHE_DIR);
    res.json({ summary });
  });

  // Upload local audio/video/subtitle files from client disk
  app.post('/api/library/upload', upload.array('files', 50), async (req, res) => {
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      res.status(400).json({ error: 'No files uploaded' });
      return;
    }

    db.upsertFolder(UPLOADS_DIR, 'mixed');
    const imported = [];
    const errors: string[] = [];

    for (const file of files) {
      const ext = path.extname(file.originalname).toLowerCase();
      if (SUPPORTED_AUDIO_EXTENSIONS.includes(ext) || SUPPORTED_VIDEO_EXTENSIONS.includes(ext)) {
        try {
          const probed = await probeMediaFile(file.path, CACHE_DIR);
          // Preserve clean original display title if tags lack title
          if (!probed.title || probed.title.startsWith('17')) {
            probed.title = path.basename(file.originalname, ext).replace(/[_-]+/g, ' ');
          }
          const saved = db.upsertMedia(probed);
          imported.push(saved);
        } catch (err) {
          errors.push(`${file.originalname}: ${err instanceof Error ? err.message : 'Failed to inspect media'}`);
        }
      } else {
        fs.unlinkSync(file.path);
        errors.push(`${file.originalname}: Unsupported media extension (${ext})`);
      }
    }

    res.json({ imported, errors });
  });

  // Media item update / delete
  app.patch('/api/media/:id', (req, res) => {
    const id = Number(req.params.id);
    const updated = db.updateMediaMetadata(id, req.body);
    if (!updated) {
      res.status(404).json({ error: 'Media item not found' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/media/:id', (req, res) => {
    const id = Number(req.params.id);
    const deleted = db.deleteMedia(id);
    res.json({ deleted });
  });

  // Media streaming (HTTP Byte Range OR FFmpeg live transcoding for MKV/AVI/WMV/FLAC/AC3/multi-audio)
  app.get('/api/media/:id/stream', (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length');

    const id = Number(req.params.id);
    const item = db.getMediaById(id);
    if (!item) {
      res.status(404).json({ error: 'Media item not found' });
      return;
    }
    if (!fs.existsSync(item.filePath)) {
      db.markMissing(item.id, true);
      res.status(404).json({ error: 'Source file is unavailable or drive disconnected' });
      return;
    }

    const ext = path.extname(item.filePath).toLowerCase();
    const requestedAudioTrack = Number(req.query.audioTrack ?? 0) || 0;
    const startSec = Math.max(0, Number(req.query.start ?? 0) || 0);
    const forceTranscode = req.query.transcode === '1' || requestedAudioTrack > 0 || !BROWSER_NATIVE_EXTS.has(ext);

    if (!forceTranscode && startSec === 0) {
      const stat = fs.statSync(item.filePath);
      const mimeType = MIME_TYPES[ext] || (item.type === 'video' ? 'video/mp4' : 'audio/mpeg');
      const range = req.headers.range;

      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
        if (Number.isNaN(start) || start >= stat.size || end >= stat.size) {
          res.status(416).set('Content-Range', `bytes */${stat.size}`).end();
          return;
        }
        const chunkSize = end - start + 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize,
          'Content-Type': mimeType,
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length',
        });
        fs.createReadStream(item.filePath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          'Content-Length': stat.size,
          'Content-Type': mimeType,
          'Accept-Ranges': 'bytes',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length',
        });
        fs.createReadStream(item.filePath).pipe(res);
      }
      return;
    }

    // Real-time FFmpeg transcode for MKV/AVI/WMV/FLV/AC3/DTS/WMA/ALAC/APE or alternate audio track
    if (!hasFfmpeg) {
      res.status(501).json({ error: 'FFmpeg is unavailable for format transcoding' });
      return;
    }

    const ffArgs: string[] = [];
    if (startSec > 0) {
      ffArgs.push('-ss', String(startSec));
    }
    ffArgs.push('-i', item.filePath);

    if (item.type === 'video') {
      res.setHeader('Content-Type', 'video/mp4');
      ffArgs.push(
        '-map', '0:v:0',
        '-map', `0:a:${requestedAudioTrack}?`,
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-tune', 'zerolatency',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-movflags', 'frag_keyframe+empty_moov+default_base_moof',
        '-f', 'mp4',
        'pipe:1',
      );
    } else {
      res.setHeader('Content-Type', 'audio/mpeg');
      ffArgs.push(
        '-map', `0:a:${requestedAudioTrack}?`,
        '-c:a', 'libmp3lame',
        '-b:a', '320k',
        '-f', 'mp3',
        'pipe:1',
      );
    }

    const ffProc = spawn('ffmpeg', ffArgs, { stdio: ['ignore', 'pipe', 'ignore'] });
    ffProc.stdout.pipe(res);

    const cleanup = () => {
      if (!ffProc.killed) {
        ffProc.kill('SIGKILL');
      }
    };
    req.on('close', cleanup);
    ffProc.on('error', () => {
      if (!res.headersSent) res.status(500).end();
    });
  });

  // Subtitles (Embedded via FFmpeg -> VTT, or External uploaded/sidecar -> VTT)
  app.get('/api/media/:id/subtitle/:trackIndex', async (req, res) => {
    const id = Number(req.params.id);
    const trackIndex = Number(req.params.trackIndex);
    const item = db.getMediaById(id);
    if (!item) {
      res.status(404).json({ error: 'Media item not found' });
      return;
    }

    const track = item.subtitleTracks[trackIndex];
    if (!track) {
      res.status(404).json({ error: 'Subtitle track not found' });
      return;
    }

    res.setHeader('Content-Type', 'text/vtt; charset=utf-8');

    if (track.external && track.id) {
      const subRow = db.getSubtitleById(track.id);
      if (!subRow) {
        res.status(404).end();
        return;
      }
      res.send(convertSubtitleToVtt(subRow.content, `.${subRow.format}`));
      return;
    }

    if (!hasFfmpeg || !fs.existsSync(item.filePath) || track.streamIndex === undefined) {
      res.status(404).end();
      return;
    }

    try {
      const { stdout } = await execFileAsync(
        'ffmpeg',
        ['-i', item.filePath, '-map', `0:${track.streamIndex}`, '-f', 'webvtt', 'pipe:1'],
        { timeout: 10000, maxBuffer: 5 * 1024 * 1024 },
      );
      res.send(stdout);
    } catch {
      res.status(422).send('WEBVTT\n\n');
    }
  });

  app.post('/api/media/:id/subtitles', upload.single('subtitle'), (req, res) => {
    const id = Number(req.params.id);
    const item = db.getMediaById(id);
    if (!item) {
      res.status(404).json({ error: 'Media item not found' });
      return;
    }

    if (req.file) {
      const ext = path.extname(req.file.originalname).toLowerCase();
      if (!SUPPORTED_SUBTITLE_EXTENSIONS.includes(ext)) {
        fs.unlinkSync(req.file.path);
        res.status(400).json({ error: `Unsupported subtitle extension: ${ext}` });
        return;
      }
      const content = fs.readFileSync(req.file.path, 'utf8');
      const label = (req.body.label as string) || path.basename(req.file.originalname, ext);
      const language = (req.body.language as string) || 'en';
      db.addExternalSubtitle(id, label, language, ext.replace('.', ''), content, req.file.path);
      res.json({ media: db.getMediaById(id) });
      return;
    }

    const { label, language, format, content } = req.body as {
      label?: string;
      language?: string;
      format?: string;
      content?: string;
    };
    if (!content) {
      res.status(400).json({ error: 'Subtitle file or content is required' });
      return;
    }
    db.addExternalSubtitle(id, label || 'Custom Subtitles', language || 'en', format || 'srt', content, null);
    res.json({ media: db.getMediaById(id) });
  });

  // Lyrics
  app.get('/api/media/:id/lyrics', (req, res) => {
    const id = Number(req.params.id);
    const record = db.getLyrics(id);
    res.json({ lyrics: record });
  });

  app.put('/api/media/:id/lyrics', (req, res) => {
    const id = Number(req.params.id);
    const { content, format, source } = req.body as { content: string; format?: 'lrc' | 'plain'; source?: string };
    const saved = db.saveLyrics(id, content || '', format || 'lrc', source || 'manual');
    res.json({ lyrics: saved });
  });

  // Favorites & Progress
  app.post('/api/favorites/:id/toggle', (req, res) => {
    const id = Number(req.params.id);
    const isFavorite = db.toggleFavorite(id);
    res.json({ mediaId: id, isFavorite });
  });

  app.post('/api/media/:id/progress', (req, res) => {
    const id = Number(req.params.id);
    const { positionSeconds, durationSeconds, markPlayed } = req.body as {
      positionSeconds: number;
      durationSeconds: number;
      markPlayed?: boolean;
    };
    db.recordProgress(id, Number(positionSeconds || 0), Number(durationSeconds || 0), Boolean(markPlayed));
    res.json({ ok: true });
  });

  // Playlists
  app.get('/api/playlists', (_req, res) => {
    res.json({ playlists: db.listPlaylists() });
  });

  app.post('/api/playlists', (req, res) => {
    const { name, description } = req.body as { name?: string; description?: string };
    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Playlist name is required' });
      return;
    }
    res.json({ playlist: db.createPlaylist(name, description || '') });
  });

  app.patch('/api/playlists/:id', (req, res) => {
    const id = Number(req.params.id);
    const { name, description } = req.body as { name?: string; description?: string };
    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Playlist name is required' });
      return;
    }
    const updated = db.renamePlaylist(id, name, description);
    if (!updated) {
      res.status(404).json({ error: 'Playlist not found' });
      return;
    }
    res.json({ playlist: updated });
  });

  app.delete('/api/playlists/:id', (req, res) => {
    const id = Number(req.params.id);
    res.json({ deleted: db.deletePlaylist(id) });
  });

  app.post('/api/playlists/:id/items', (req, res) => {
    const id = Number(req.params.id);
    const { mediaId } = req.body as { mediaId: number };
    const updated = db.addPlaylistItem(id, Number(mediaId));
    res.json({ playlist: updated });
  });

  app.delete('/api/playlists/:id/items/:itemId', (req, res) => {
    const id = Number(req.params.id);
    const itemId = Number(req.params.itemId);
    const updated = db.removePlaylistItem(id, itemId);
    res.json({ playlist: updated });
  });

  app.put('/api/playlists/:id/reorder', (req, res) => {
    const id = Number(req.params.id);
    const { orderedItemIds } = req.body as { orderedItemIds: number[] };
    const updated = db.reorderPlaylistItems(id, orderedItemIds || []);
    res.json({ playlist: updated });
  });

  app.post('/api/playlists/import', (req, res) => {
    const { name, fileName, content } = req.body as { name?: string; fileName: string; content: string };
    const parsed = parsePlaylistFile(content || '', fileName || 'import.m3u');
    const playlistName = name?.trim() || (fileName || 'Imported Playlist').replace(/\.[^.]+$/, '');
    const playlist = db.createPlaylist(playlistName, `Imported from ${fileName}`);
    const allMedia = db.listMedia();

    let matched = 0;
    for (const entry of parsed.entries) {
      const targetBase = path.basename(entry.path).toLowerCase();
      const found = allMedia.find(
        (m) => m.filePath === entry.path || m.fileName.toLowerCase() === targetBase || m.title.toLowerCase() === (entry.title || '').toLowerCase(),
      );
      if (found) {
        db.addPlaylistItem(playlist.id, found.id);
        matched += 1;
      }
    }

    res.json({
      playlist: db.listPlaylists().find((p) => p.id === playlist.id),
      totalEntries: parsed.entries.length,
      matchedEntries: matched,
    });
  });

  app.get('/api/playlists/:id/export', (req, res) => {
    const id = Number(req.params.id);
    const format = ((req.query.format as string) || 'm3u8').toLowerCase() as 'm3u' | 'm3u8' | 'pls';
    const playlist = db.listPlaylists().find((p) => p.id === id);
    if (!playlist) {
      res.status(404).json({ error: 'Playlist not found' });
      return;
    }
    const items = (playlist.items || []).map((i) => ({
      filePath: i.media.filePath,
      title: i.media.title,
      artist: i.media.artist,
      duration: i.media.duration,
    }));
    const body = exportPlaylistContent(playlist.name, items, format);
    const safeFile = playlist.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFile}.${format}"`);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(body);
  });

  // Audio Settings & App Settings
  app.get('/api/audio-settings', (_req, res) => {
    res.json(db.getAudioSettings());
  });

  app.put('/api/audio-settings', (req, res) => {
    res.json(db.saveAudioSettings(req.body));
  });

  app.get('/api/settings', (_req, res) => {
    res.json(db.getAppSettings());
  });

  app.put('/api/settings', (req, res) => {
    res.json(db.saveAppSettings(req.body));
  });

  app.get('/api/backup', (_req, res) => {
    res.setHeader('Content-Disposition', 'attachment; filename="carbon-player-backup.json"');
    res.json(db.exportBackup());
  });

  app.post('/api/restore', (req, res) => {
    db.restoreBackup(req.body);
    res.json({
      audioSettings: db.getAudioSettings(),
      appSettings: db.getAppSettings(),
    });
  });

  // Mount Vite in dev, or static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CARBON PLAYER server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CARBON PLAYER server:', err);
  process.exit(1);
});
