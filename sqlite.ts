import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AppSettings,
  AudioSettings,
  AudioTrackInfo,
  LibraryFolder,
  LyricsRecord,
  MediaItem,
  MediaType,
  PlaybackHistoryItem,
  Playlist,
  PlaylistItem,
  SubtitleTrackInfo,
} from '../types/media';
import { EQ_PRESETS } from '../utils/formatters';

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  preset: 'Flat',
  bands: [...EQ_PRESETS.Flat],
  preamp: 0,
  replayGain: true,
  normalization: false,
  gapless: true,
  crossfadeSeconds: 2,
  outputDeviceId: 'default',
  eqEnabled: true,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  general: {
    startPage: 'home',
    resumePlaybackOnLaunch: false,
    rememberVideoPosition: true,
    defaultVolume: 0.8,
  },
  appearance: {
    skin: 'classic',
    accentColor: '#1677FF',
    compactDensity: false,
    showWaveform: true,
    defaultViewMode: 'grid',
  },
  video: {
    defaultAspectRatio: 'auto',
    defaultSpeed: 1,
    hardwareAcceleration: true,
    autoHideControlsMs: 3000,
  },
  subtitles: {
    fontSize: 20,
    color: '#FFFFFF',
    backgroundOpacity: 0.65,
    delaySeconds: 0,
  },
  privacy: {
    enableOnlineMetadata: false,
    enableOnlineLyrics: false,
    recordPlaybackHistory: true,
  },
  shortcuts: {
    playPause: 'Space',
    openMedia: 'Ctrl+O',
    openFolder: 'Ctrl+Shift+O',
    search: 'Ctrl+F',
    seekBackward: 'ArrowLeft',
    seekForward: 'ArrowRight',
    volumeUp: 'ArrowUp',
    volumeDown: 'ArrowDown',
    fullscreen: 'F',
    mute: 'M',
    next: 'N',
    previous: 'P',
    lyrics: 'L',
    equalizer: 'E',
  },
};

export interface UpsertMediaInput {
  filePath: string;
  fileName: string;
  type: MediaType;
  title: string;
  artist: string;
  album: string;
  genre: string;
  trackNumber: number;
  releaseYear: number | null;
  duration: number;
  format: string;
  audioCodec: string;
  videoCodec: string | null;
  width: number | null;
  height: number | null;
  fps: number | null;
  bitrate: number;
  sampleRate: number;
  channels: number;
  fileSize: number;
  artworkPath: string | null;
  audioTracks: AudioTrackInfo[];
  subtitleTracks: SubtitleTrackInfo[];
  fileHash: string;
}

export class CarbonDatabase {
  public readonly db: DatabaseSync;

  constructor(dbPath: string) {
    const dir = path.dirname(dbPath);
    if (dbPath !== ':memory:' && !fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        applied_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS library_folders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        folder_path TEXT NOT NULL UNIQUE,
        media_type TEXT NOT NULL DEFAULT 'mixed',
        last_scanned_at TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS artists (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        artwork_path TEXT,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS albums (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        artist_name TEXT NOT NULL,
        release_year INTEGER,
        artwork_path TEXT,
        UNIQUE(name, artist_name)
      );

      CREATE TABLE IF NOT EXISTS genres (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE
      );

      CREATE TABLE IF NOT EXISTS media_files (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        file_path TEXT NOT NULL UNIQUE,
        file_name TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('audio', 'video')),
        title TEXT NOT NULL,
        artist TEXT NOT NULL DEFAULT 'Unknown Artist',
        album TEXT NOT NULL DEFAULT 'Unknown Album',
        genre TEXT NOT NULL DEFAULT 'Unknown',
        track_number INTEGER NOT NULL DEFAULT 0,
        release_year INTEGER,
        duration REAL NOT NULL DEFAULT 0,
        format TEXT NOT NULL DEFAULT '',
        audio_codec TEXT NOT NULL DEFAULT '',
        video_codec TEXT,
        width INTEGER,
        height INTEGER,
        fps REAL,
        bitrate INTEGER NOT NULL DEFAULT 0,
        sample_rate INTEGER NOT NULL DEFAULT 44100,
        channels INTEGER NOT NULL DEFAULT 2,
        file_size INTEGER NOT NULL DEFAULT 0,
        artwork_path TEXT,
        audio_tracks_json TEXT NOT NULL DEFAULT '[]',
        subtitle_tracks_json TEXT NOT NULL DEFAULT '[]',
        missing INTEGER NOT NULL DEFAULT 0,
        file_hash TEXT NOT NULL DEFAULT '',
        play_count INTEGER NOT NULL DEFAULT 0,
        last_played_at TEXT,
        added_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_media_type ON media_files(type);
      CREATE INDEX IF NOT EXISTS idx_media_artist ON media_files(artist);
      CREATE INDEX IF NOT EXISTS idx_media_album ON media_files(album);
      CREATE INDEX IF NOT EXISTS idx_media_genre ON media_files(genre);
      CREATE INDEX IF NOT EXISTS idx_media_title ON media_files(title);
      CREATE INDEX IF NOT EXISTS idx_media_hash ON media_files(file_hash);

      CREATE TABLE IF NOT EXISTS playlists (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS playlist_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
        media_id INTEGER NOT NULL REFERENCES media_files(id) ON DELETE CASCADE,
        position INTEGER NOT NULL DEFAULT 0,
        added_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_playlist_items_pid ON playlist_items(playlist_id, position);

      CREATE TABLE IF NOT EXISTS playback_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        media_id INTEGER NOT NULL REFERENCES media_files(id) ON DELETE CASCADE,
        played_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_history_played_at ON playback_history(played_at DESC);

      CREATE TABLE IF NOT EXISTS favorites (
        media_id INTEGER PRIMARY KEY REFERENCES media_files(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS lyrics (
        media_id INTEGER PRIMARY KEY REFERENCES media_files(id) ON DELETE CASCADE,
        format TEXT NOT NULL DEFAULT 'lrc' CHECK(format IN ('lrc', 'plain')),
        content TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'local',
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS subtitles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        media_id INTEGER NOT NULL REFERENCES media_files(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'en',
        format TEXT NOT NULL DEFAULT 'srt',
        file_path TEXT,
        content TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS watched_progress (
        media_id INTEGER PRIMARY KEY REFERENCES media_files(id) ON DELETE CASCADE,
        position_seconds REAL NOT NULL DEFAULT 0,
        duration_seconds REAL NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS audio_settings (
        id INTEGER PRIMARY KEY CHECK(id = 1),
        preset TEXT NOT NULL DEFAULT 'Flat',
        bands_json TEXT NOT NULL,
        preamp REAL NOT NULL DEFAULT 0,
        replay_gain INTEGER NOT NULL DEFAULT 1,
        normalization INTEGER NOT NULL DEFAULT 0,
        gapless INTEGER NOT NULL DEFAULT 1,
        crossfade_seconds REAL NOT NULL DEFAULT 2,
        output_device_id TEXT NOT NULL DEFAULT 'default',
        eq_enabled INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS application_settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);

    const eqRow = this.db.prepare('SELECT id FROM audio_settings WHERE id = 1').get();
    if (!eqRow) {
      this.saveAudioSettings(DEFAULT_AUDIO_SETTINGS);
    }

    const appRow = this.db.prepare('SELECT key FROM application_settings WHERE key = ?').get('app_settings');
    if (!appRow) {
      this.saveAppSettings(DEFAULT_APP_SETTINGS);
    }
  }

  public checkIntegrity(): boolean {
    const row = this.db.prepare('PRAGMA integrity_check').get() as { integrity_check: string } | undefined;
    return row?.integrity_check === 'ok';
  }

  private hydrateMediaRow(row: Record<string, unknown>): MediaItem {
    const mediaId = Number(row.id);
    const externalSubs = this.db
      .prepare('SELECT id, label, language, format, file_path FROM subtitles WHERE media_id = ? ORDER BY id ASC')
      .all(mediaId) as { id: number; label: string; language: string; format: string; file_path: string | null }[];

    let embeddedAudio: AudioTrackInfo[] = [];
    let embeddedSubs: SubtitleTrackInfo[] = [];
    try {
      embeddedAudio = JSON.parse(String(row.audio_tracks_json || '[]'));
    } catch {
      embeddedAudio = [];
    }
    try {
      embeddedSubs = JSON.parse(String(row.subtitle_tracks_json || '[]'));
    } catch {
      embeddedSubs = [];
    }

    const combinedSubs: SubtitleTrackInfo[] = [
      ...embeddedSubs,
      ...externalSubs.map((s, idx) => ({
        index: embeddedSubs.length + idx,
        id: s.id,
        label: s.label,
        language: s.language,
        format: s.format,
        external: true,
        filePath: s.file_path ?? undefined,
      })),
    ];

    return {
      id: mediaId,
      filePath: String(row.file_path),
      fileName: String(row.file_name),
      type: row.type as MediaType,
      title: String(row.title),
      artist: String(row.artist),
      album: String(row.album),
      genre: String(row.genre),
      trackNumber: Number(row.track_number || 0),
      releaseYear: row.release_year != null ? Number(row.release_year) : null,
      duration: Number(row.duration || 0),
      format: String(row.format || ''),
      audioCodec: String(row.audio_codec || ''),
      videoCodec: row.video_codec != null ? String(row.video_codec) : null,
      width: row.width != null ? Number(row.width) : null,
      height: row.height != null ? Number(row.height) : null,
      fps: row.fps != null ? Number(row.fps) : null,
      bitrate: Number(row.bitrate || 0),
      sampleRate: Number(row.sample_rate || 44100),
      channels: Number(row.channels || 2),
      fileSize: Number(row.file_size || 0),
      artworkPath: row.artwork_path != null ? String(row.artwork_path) : null,
      audioTracks: embeddedAudio,
      subtitleTracks: combinedSubs,
      missing: Boolean(row.missing),
      fileHash: String(row.file_hash || ''),
      playCount: Number(row.play_count || 0),
      lastPlayedAt: row.last_played_at != null ? String(row.last_played_at) : null,
      addedAt: String(row.added_at),
      isFavorite: Boolean(row.is_favorite),
      watchedPosition: Number(row.watched_position || 0),
    };
  }

  public listMedia(filters?: { type?: MediaType; query?: string; format?: string }): MediaItem[] {
    let sql = `
      SELECT m.*,
        CASE WHEN f.media_id IS NOT NULL THEN 1 ELSE 0 END AS is_favorite,
        COALESCE(w.position_seconds, 0) AS watched_position
      FROM media_files m
      LEFT JOIN favorites f ON f.media_id = m.id
      LEFT JOIN watched_progress w ON w.media_id = m.id
      WHERE 1 = 1
    `;
    const params: (string | number)[] = [];
    if (filters?.type) {
      sql += ' AND m.type = ?';
      params.push(filters.type);
    }
    if (filters?.format) {
      sql += ' AND UPPER(m.format) = UPPER(?)';
      params.push(filters.format);
    }
    if (filters?.query && filters.query.trim()) {
      const q = `%${filters.query.trim()}%`;
      sql += ' AND (m.title LIKE ? OR m.artist LIKE ? OR m.album LIKE ? OR m.genre LIKE ? OR m.file_name LIKE ? OR m.format LIKE ?)';
      params.push(q, q, q, q, q, q);
    }
    sql += ' ORDER BY m.added_at DESC, m.album ASC, m.track_number ASC, m.title ASC';

    const rows = this.db.prepare(sql).all(...params) as Record<string, unknown>[];
    return rows.map((r) => this.hydrateMediaRow(r));
  }

  public getMediaById(id: number): MediaItem | null {
    const row = this.db
      .prepare(
        `SELECT m.*,
          CASE WHEN f.media_id IS NOT NULL THEN 1 ELSE 0 END AS is_favorite,
          COALESCE(w.position_seconds, 0) AS watched_position
         FROM media_files m
         LEFT JOIN favorites f ON f.media_id = m.id
         LEFT JOIN watched_progress w ON w.media_id = m.id
         WHERE m.id = ?`,
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.hydrateMediaRow(row) : null;
  }

  public getMediaByPath(filePath: string): MediaItem | null {
    const row = this.db
      .prepare(
        `SELECT m.*,
          CASE WHEN f.media_id IS NOT NULL THEN 1 ELSE 0 END AS is_favorite,
          COALESCE(w.position_seconds, 0) AS watched_position
         FROM media_files m
         LEFT JOIN favorites f ON f.media_id = m.id
         LEFT JOIN watched_progress w ON w.media_id = m.id
         WHERE m.file_path = ?`,
      )
      .get(filePath) as Record<string, unknown> | undefined;
    return row ? this.hydrateMediaRow(row) : null;
  }

  public upsertMedia(input: UpsertMediaInput): MediaItem {
    // Sync normalized lookup tables
    if (input.artist) {
      this.db
        .prepare('INSERT INTO artists (name, artwork_path) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET artwork_path = COALESCE(artists.artwork_path, excluded.artwork_path)')
        .run(input.artist, input.artworkPath);
    }
    if (input.album) {
      this.db
        .prepare(
          'INSERT INTO albums (name, artist_name, release_year, artwork_path) VALUES (?, ?, ?, ?) ON CONFLICT(name, artist_name) DO UPDATE SET artwork_path = COALESCE(albums.artwork_path, excluded.artwork_path), release_year = COALESCE(albums.release_year, excluded.release_year)',
        )
        .run(input.album, input.artist, input.releaseYear, input.artworkPath);
    }
    if (input.genre) {
      this.db.prepare('INSERT OR IGNORE INTO genres (name) VALUES (?)').run(input.genre);
    }

    // Check if missing file with same hash exists (recover moved media)
    const existingByPath = this.db.prepare('SELECT id FROM media_files WHERE file_path = ?').get(input.filePath) as { id: number } | undefined;
    if (!existingByPath && input.fileHash) {
      const movedRow = this.db
        .prepare('SELECT id FROM media_files WHERE file_hash = ? AND missing = 1 LIMIT 1')
        .get(input.fileHash) as { id: number } | undefined;
      if (movedRow) {
        this.db
          .prepare('UPDATE media_files SET file_path = ?, file_name = ?, missing = 0 WHERE id = ?')
          .run(input.filePath, input.fileName, movedRow.id);
      }
    }

    this.db
      .prepare(
        `INSERT INTO media_files (
          file_path, file_name, type, title, artist, album, genre, track_number, release_year,
          duration, format, audio_codec, video_codec, width, height, fps, bitrate, sample_rate,
          channels, file_size, artwork_path, audio_tracks_json, subtitle_tracks_json, missing, file_hash
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
        ON CONFLICT(file_path) DO UPDATE SET
          file_name = excluded.file_name,
          type = excluded.type,
          title = excluded.title,
          artist = excluded.artist,
          album = excluded.album,
          genre = excluded.genre,
          track_number = excluded.track_number,
          release_year = excluded.release_year,
          duration = excluded.duration,
          format = excluded.format,
          audio_codec = excluded.audio_codec,
          video_codec = excluded.video_codec,
          width = excluded.width,
          height = excluded.height,
          fps = excluded.fps,
          bitrate = excluded.bitrate,
          sample_rate = excluded.sample_rate,
          channels = excluded.channels,
          file_size = excluded.file_size,
          artwork_path = COALESCE(excluded.artwork_path, media_files.artwork_path),
          audio_tracks_json = excluded.audio_tracks_json,
          subtitle_tracks_json = excluded.subtitle_tracks_json,
          missing = 0,
          file_hash = excluded.file_hash`,
      )
      .run(
        input.filePath,
        input.fileName,
        input.type,
        input.title,
        input.artist,
        input.album,
        input.genre,
        input.trackNumber,
        input.releaseYear,
        input.duration,
        input.format,
        input.audioCodec,
        input.videoCodec,
        input.width,
        input.height,
        input.fps,
        input.bitrate,
        input.sampleRate,
        input.channels,
        input.fileSize,
        input.artworkPath,
        JSON.stringify(input.audioTracks),
        JSON.stringify(input.subtitleTracks),
        input.fileHash,
      );

    return this.getMediaByPath(input.filePath)!;
  }

  public updateMediaMetadata(
    id: number,
    patch: Partial<{ title: string; artist: string; album: string; genre: string; trackNumber: number; releaseYear: number | null }>,
  ): MediaItem | null {
    const existing = this.getMediaById(id);
    if (!existing) return null;
    this.db
      .prepare(
        `UPDATE media_files SET
          title = ?, artist = ?, album = ?, genre = ?, track_number = ?, release_year = ?
         WHERE id = ?`,
      )
      .run(
        patch.title ?? existing.title,
        patch.artist ?? existing.artist,
        patch.album ?? existing.album,
        patch.genre ?? existing.genre,
        patch.trackNumber ?? existing.trackNumber,
        patch.releaseYear !== undefined ? patch.releaseYear : existing.releaseYear,
        id,
      );
    return this.getMediaById(id);
  }

  public markMissing(id: number, missing: boolean): void {
    this.db.prepare('UPDATE media_files SET missing = ? WHERE id = ?').run(missing ? 1 : 0, id);
  }

  public deleteMedia(id: number): boolean {
    const info = this.db.prepare('DELETE FROM media_files WHERE id = ?').run(id);
    return Number(info.changes) > 0;
  }

  public findDuplicates(): { fileHash: string; items: MediaItem[] }[] {
    const dupHashes = this.db
      .prepare("SELECT file_hash FROM media_files WHERE file_hash != '' GROUP BY file_hash HAVING COUNT(*) > 1")
      .all() as { file_hash: string }[];
    return dupHashes.map((row) => {
      const items = (
        this.db
          .prepare(
            `SELECT m.*, CASE WHEN f.media_id IS NOT NULL THEN 1 ELSE 0 END AS is_favorite, COALESCE(w.position_seconds, 0) AS watched_position
             FROM media_files m LEFT JOIN favorites f ON f.media_id = m.id LEFT JOIN watched_progress w ON w.media_id = m.id
             WHERE m.file_hash = ?`,
          )
          .all(row.file_hash) as Record<string, unknown>[]
      ).map((r) => this.hydrateMediaRow(r));
      return { fileHash: row.file_hash, items };
    });
  }

  // Folders
  public listFolders(): LibraryFolder[] {
    const rows = this.db.prepare('SELECT * FROM library_folders ORDER BY created_at ASC').all() as Record<string, unknown>[];
    return rows.map((r) => {
      const folderPath = String(r.folder_path);
      const countRow = this.db
        .prepare('SELECT COUNT(*) as c FROM media_files WHERE file_path LIKE ?')
        .get(`${folderPath}%`) as { c: number };
      return {
        id: Number(r.id),
        folderPath,
        mediaType: r.media_type as 'music' | 'video' | 'mixed',
        lastScannedAt: r.last_scanned_at ? String(r.last_scanned_at) : null,
        itemCount: Number(countRow?.c || 0),
        available: fs.existsSync(folderPath),
      };
    });
  }

  public upsertFolder(folderPath: string, mediaType: 'music' | 'video' | 'mixed'): LibraryFolder {
    this.db
      .prepare(
        `INSERT INTO library_folders (folder_path, media_type, last_scanned_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(folder_path) DO UPDATE SET
           media_type = excluded.media_type,
           last_scanned_at = datetime('now')`,
      )
      .run(folderPath, mediaType);
    return this.listFolders().find((f) => f.folderPath === folderPath)!;
  }

  public removeFolder(id: number, removeItems = true): boolean {
    const row = this.db.prepare('SELECT folder_path FROM library_folders WHERE id = ?').get(id) as { folder_path: string } | undefined;
    if (!row) return false;
    if (removeItems) {
      this.db.prepare('DELETE FROM media_files WHERE file_path LIKE ?').run(`${row.folder_path}%`);
    }
    this.db.prepare('DELETE FROM library_folders WHERE id = ?').run(id);
    return true;
  }

  // Favorites
  public toggleFavorite(mediaId: number): boolean {
    const exists = this.db.prepare('SELECT 1 FROM favorites WHERE media_id = ?').get(mediaId);
    if (exists) {
      this.db.prepare('DELETE FROM favorites WHERE media_id = ?').run(mediaId);
      return false;
    }
    this.db.prepare('INSERT INTO favorites (media_id) VALUES (?)').run(mediaId);
    return true;
  }

  // Progress & Playback History
  public recordProgress(mediaId: number, positionSeconds: number, durationSeconds: number, markPlayed: boolean): void {
    this.db
      .prepare(
        `INSERT INTO watched_progress (media_id, position_seconds, duration_seconds, updated_at)
         VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(media_id) DO UPDATE SET
           position_seconds = excluded.position_seconds,
           duration_seconds = excluded.duration_seconds,
           updated_at = datetime('now')`,
      )
      .run(mediaId, positionSeconds, durationSeconds);

    if (markPlayed) {
      this.db
        .prepare("UPDATE media_files SET play_count = play_count + 1, last_played_at = datetime('now') WHERE id = ?")
        .run(mediaId);
      const settings = this.getAppSettings();
      if (settings.privacy.recordPlaybackHistory) {
        this.db.prepare('INSERT INTO playback_history (media_id) VALUES (?)').run(mediaId);
      }
    }
  }

  public listHistory(limit = 50): PlaybackHistoryItem[] {
    const rows = this.db
      .prepare(
        `SELECT h.id as history_id, h.media_id, h.played_at, m.*,
          CASE WHEN f.media_id IS NOT NULL THEN 1 ELSE 0 END AS is_favorite,
          COALESCE(w.position_seconds, 0) AS watched_position
         FROM playback_history h
         JOIN media_files m ON m.id = h.media_id
         LEFT JOIN favorites f ON f.media_id = m.id
         LEFT JOIN watched_progress w ON w.media_id = m.id
         ORDER BY h.played_at DESC, h.id DESC
         LIMIT ?`,
      )
      .all(limit) as Record<string, unknown>[];

    return rows.map((r) => ({
      id: Number(r.history_id),
      mediaId: Number(r.media_id),
      playedAt: String(r.played_at),
      media: this.hydrateMediaRow(r),
    }));
  }

  // Lyrics
  public getLyrics(mediaId: number): LyricsRecord | null {
    const row = this.db.prepare('SELECT * FROM lyrics WHERE media_id = ?').get(mediaId) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      mediaId: Number(row.media_id),
      format: row.format as 'lrc' | 'plain',
      content: String(row.content),
      source: String(row.source),
      updatedAt: String(row.updated_at),
    };
  }

  public saveLyrics(mediaId: number, content: string, format: 'lrc' | 'plain', source = 'manual'): LyricsRecord {
    this.db
      .prepare(
        `INSERT INTO lyrics (media_id, format, content, source, updated_at)
         VALUES (?, ?, ?, ?, datetime('now'))
         ON CONFLICT(media_id) DO UPDATE SET
           format = excluded.format,
           content = excluded.content,
           source = excluded.source,
           updated_at = datetime('now')`,
      )
      .run(mediaId, format, content, source);
    return this.getLyrics(mediaId)!;
  }

  // Subtitles
  public addExternalSubtitle(
    mediaId: number,
    label: string,
    language: string,
    format: string,
    content: string,
    filePath: string | null = null,
  ): number {
    const info = this.db
      .prepare('INSERT INTO subtitles (media_id, label, language, format, file_path, content) VALUES (?, ?, ?, ?, ?, ?)')
      .run(mediaId, label, language, format, filePath, content);
    return Number(info.lastInsertRowid);
  }

  public getSubtitleById(subId: number): { id: number; mediaId: number; label: string; language: string; format: string; content: string; filePath: string | null } | null {
    const row = this.db.prepare('SELECT * FROM subtitles WHERE id = ?').get(subId) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      id: Number(row.id),
      mediaId: Number(row.media_id),
      label: String(row.label),
      language: String(row.language),
      format: String(row.format),
      content: String(row.content),
      filePath: row.file_path ? String(row.file_path) : null,
    };
  }

  // Playlists (Custom + Smart)
  public listPlaylists(): Playlist[] {
    const allMedia = this.listMedia();
    const smartPlaylists: Playlist[] = [
      this.buildSmartPlaylist(-1, 'Recently Played', 'Tracks and videos you played most recently', 'recent',
        allMedia.filter((m) => m.lastPlayedAt !== null).sort((a, b) => (b.lastPlayedAt || '').localeCompare(a.lastPlayedAt || '')).slice(0, 30)),
      this.buildSmartPlaylist(-2, 'Recently Added', 'Newest media imported into Carbon Player', 'added',
        [...allMedia].sort((a, b) => b.addedAt.localeCompare(a.addedAt)).slice(0, 30)),
      this.buildSmartPlaylist(-3, 'Most Played', 'Your highest rotation tracks and videos', 'most_played',
        allMedia.filter((m) => m.playCount > 0).sort((a, b) => b.playCount - a.playCount).slice(0, 30)),
      this.buildSmartPlaylist(-4, 'Favorites', 'All starred music and movies', 'favorites',
        allMedia.filter((m) => m.isFavorite)),
      this.buildSmartPlaylist(-5, 'Never Played', 'Unplayed items waiting in your library', 'never_played',
        allMedia.filter((m) => m.playCount === 0)),
    ];

    const customRows = this.db.prepare('SELECT * FROM playlists ORDER BY updated_at DESC, id DESC').all() as Record<string, unknown>[];
    const customPlaylists: Playlist[] = customRows.map((p) => {
      const pid = Number(p.id);
      const itemRows = this.db
        .prepare(
          `SELECT pi.id as pi_id, pi.playlist_id, pi.media_id, pi.position, pi.added_at as pi_added_at, m.*,
            CASE WHEN f.media_id IS NOT NULL THEN 1 ELSE 0 END AS is_favorite,
            COALESCE(w.position_seconds, 0) AS watched_position
           FROM playlist_items pi
           JOIN media_files m ON m.id = pi.media_id
           LEFT JOIN favorites f ON f.media_id = m.id
           LEFT JOIN watched_progress w ON w.media_id = m.id
           WHERE pi.playlist_id = ?
           ORDER BY pi.position ASC, pi.id ASC`,
        )
        .all(pid) as Record<string, unknown>[];

      const items: PlaylistItem[] = itemRows.map((r) => ({
        id: Number(r.pi_id),
        playlistId: Number(r.playlist_id),
        mediaId: Number(r.media_id),
        position: Number(r.position),
        addedAt: String(r.pi_added_at),
        media: this.hydrateMediaRow(r),
      }));

      return {
        id: pid,
        name: String(p.name),
        description: String(p.description || ''),
        isSmart: false,
        createdAt: String(p.created_at),
        updatedAt: String(p.updated_at),
        itemCount: items.length,
        coverPath: items.find((i) => i.media.artworkPath)?.media.artworkPath ?? null,
        items,
      };
    });

    return [...smartPlaylists, ...customPlaylists];
  }

  private buildSmartPlaylist(id: number, name: string, description: string, smartKey: string, mediaList: MediaItem[]): Playlist {
    return {
      id,
      name,
      description,
      isSmart: true,
      smartKey,
      createdAt: '',
      updatedAt: '',
      itemCount: mediaList.length,
      coverPath: mediaList.find((m) => m.artworkPath)?.artworkPath ?? null,
      items: mediaList.map((m, idx) => ({
        id: id * 10000 - idx,
        playlistId: id,
        mediaId: m.id,
        position: idx,
        addedAt: m.addedAt,
        media: m,
      })),
    };
  }

  public createPlaylist(name: string, description = ''): Playlist {
    const info = this.db.prepare('INSERT INTO playlists (name, description) VALUES (?, ?)').run(name.trim(), description.trim());
    const id = Number(info.lastInsertRowid);
    return this.listPlaylists().find((p) => p.id === id)!;
  }

  public renamePlaylist(id: number, name: string, description?: string): Playlist | null {
    const existing = this.db.prepare('SELECT * FROM playlists WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) return null;
    this.db
      .prepare("UPDATE playlists SET name = ?, description = ?, updated_at = datetime('now') WHERE id = ?")
      .run(name.trim(), description !== undefined ? description : String(existing.description), id);
    return this.listPlaylists().find((p) => p.id === id) ?? null;
  }

  public deletePlaylist(id: number): boolean {
    const info = this.db.prepare('DELETE FROM playlists WHERE id = ?').run(id);
    return Number(info.changes) > 0;
  }

  public addPlaylistItem(playlistId: number, mediaId: number): Playlist | null {
    const maxPosRow = this.db
      .prepare('SELECT COALESCE(MAX(position), -1) as max_pos FROM playlist_items WHERE playlist_id = ?')
      .get(playlistId) as { max_pos: number };
    this.db
      .prepare('INSERT INTO playlist_items (playlist_id, media_id, position) VALUES (?, ?, ?)')
      .run(playlistId, mediaId, Number(maxPosRow.max_pos) + 1);
    this.db.prepare("UPDATE playlists SET updated_at = datetime('now') WHERE id = ?").run(playlistId);
    return this.listPlaylists().find((p) => p.id === playlistId) ?? null;
  }

  public removePlaylistItem(playlistId: number, playlistItemId: number): Playlist | null {
    this.db.prepare('DELETE FROM playlist_items WHERE id = ? AND playlist_id = ?').run(playlistItemId, playlistId);
    this.db.prepare("UPDATE playlists SET updated_at = datetime('now') WHERE id = ?").run(playlistId);
    return this.listPlaylists().find((p) => p.id === playlistId) ?? null;
  }

  public reorderPlaylistItems(playlistId: number, orderedItemIds: number[]): Playlist | null {
    const stmt = this.db.prepare('UPDATE playlist_items SET position = ? WHERE id = ? AND playlist_id = ?');
    orderedItemIds.forEach((itemId, idx) => {
      stmt.run(idx, itemId, playlistId);
    });
    this.db.prepare("UPDATE playlists SET updated_at = datetime('now') WHERE id = ?").run(playlistId);
    return this.listPlaylists().find((p) => p.id === playlistId) ?? null;
  }

  // Audio Settings
  public getAudioSettings(): AudioSettings {
    const row = this.db.prepare('SELECT * FROM audio_settings WHERE id = 1').get() as Record<string, unknown> | undefined;
    if (!row) return DEFAULT_AUDIO_SETTINGS;
    return {
      preset: row.preset as AudioSettings['preset'],
      bands: JSON.parse(String(row.bands_json)),
      preamp: Number(row.preamp),
      replayGain: Boolean(row.replay_gain),
      normalization: Boolean(row.normalization),
      gapless: Boolean(row.gapless),
      crossfadeSeconds: Number(row.crossfade_seconds),
      outputDeviceId: String(row.output_device_id || 'default'),
      eqEnabled: Boolean(row.eq_enabled),
    };
  }

  public saveAudioSettings(settings: AudioSettings): AudioSettings {
    this.db
      .prepare(
        `INSERT INTO audio_settings (
          id, preset, bands_json, preamp, replay_gain, normalization, gapless, crossfade_seconds, output_device_id, eq_enabled, updated_at
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
        ON CONFLICT(id) DO UPDATE SET
          preset = excluded.preset,
          bands_json = excluded.bands_json,
          preamp = excluded.preamp,
          replay_gain = excluded.replay_gain,
          normalization = excluded.normalization,
          gapless = excluded.gapless,
          crossfade_seconds = excluded.crossfade_seconds,
          output_device_id = excluded.output_device_id,
          eq_enabled = excluded.eq_enabled,
          updated_at = datetime('now')`,
      )
      .run(
        settings.preset,
        JSON.stringify(settings.bands),
        settings.preamp,
        settings.replayGain ? 1 : 0,
        settings.normalization ? 1 : 0,
        settings.gapless ? 1 : 0,
        settings.crossfadeSeconds,
        settings.outputDeviceId,
        settings.eqEnabled ? 1 : 0,
      );
    return this.getAudioSettings();
  }

  // App Settings
  public getAppSettings(): AppSettings {
    const row = this.db
      .prepare('SELECT value_json FROM application_settings WHERE key = ?')
      .get('app_settings') as { value_json: string } | undefined;
    if (!row) return DEFAULT_APP_SETTINGS;
    try {
      const parsed = JSON.parse(row.value_json);
      return {
        general: { ...DEFAULT_APP_SETTINGS.general, ...parsed.general },
        appearance: { ...DEFAULT_APP_SETTINGS.appearance, ...parsed.appearance },
        video: { ...DEFAULT_APP_SETTINGS.video, ...parsed.video },
        subtitles: { ...DEFAULT_APP_SETTINGS.subtitles, ...parsed.subtitles },
        privacy: { ...DEFAULT_APP_SETTINGS.privacy, ...parsed.privacy },
        shortcuts: { ...DEFAULT_APP_SETTINGS.shortcuts, ...parsed.shortcuts },
      };
    } catch {
      return DEFAULT_APP_SETTINGS;
    }
  }

  public saveAppSettings(settings: AppSettings): AppSettings {
    this.db
      .prepare(
        `INSERT INTO application_settings (key, value_json, updated_at)
         VALUES ('app_settings', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`,
      )
      .run(JSON.stringify(settings));
    return this.getAppSettings();
  }

  // Backup & Restore
  public exportBackup(): Record<string, unknown> {
    return {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      audioSettings: this.getAudioSettings(),
      appSettings: this.getAppSettings(),
      folders: this.listFolders(),
      playlists: this.listPlaylists().filter((p) => !p.isSmart),
      favorites: this.db.prepare('SELECT media_id FROM favorites').all(),
      lyrics: this.db.prepare('SELECT media_id, format, content, source FROM lyrics').all(),
      watchedProgress: this.db.prepare('SELECT media_id, position_seconds, duration_seconds FROM watched_progress').all(),
    };
  }

  public restoreBackup(payload: Record<string, unknown>): void {
    if (payload.audioSettings) {
      this.saveAudioSettings(payload.audioSettings as AudioSettings);
    }
    if (payload.appSettings) {
      this.saveAppSettings(payload.appSettings as AppSettings);
    }
  }
}
