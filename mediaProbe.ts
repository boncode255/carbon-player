import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { AudioTrackInfo, MediaType, SubtitleTrackInfo } from '../types/media';
import type { UpsertMediaInput } from '../database/sqlite';
import { SUPPORTED_AUDIO_EXTENSIONS, SUPPORTED_VIDEO_EXTENSIONS } from '../utils/formatters';

const execFileAsync = promisify(execFile);

export interface ProbeStream {
  index: number;
  codec_type: string;
  codec_name?: string;
  width?: number;
  height?: number;
  r_frame_rate?: string;
  avg_frame_rate?: string;
  sample_rate?: string;
  channels?: number;
  bit_rate?: string;
  disposition?: { attached_pic?: number };
  tags?: Record<string, string>;
}

export interface ProbeResult {
  streams?: ProbeStream[];
  format?: {
    filename?: string;
    format_name?: string;
    duration?: string;
    size?: string;
    bit_rate?: string;
    tags?: Record<string, string>;
  };
}

export function classifyExtension(ext: string): MediaType | null {
  const lower = ext.toLowerCase();
  if (SUPPORTED_VIDEO_EXTENSIONS.includes(lower)) return 'video';
  if (SUPPORTED_AUDIO_EXTENSIONS.includes(lower)) return 'audio';
  return null;
}

export function computeQuickFileHash(filePath: string): string {
  const stat = fs.statSync(filePath);
  const fd = fs.openSync(filePath, 'r');
  try {
    const sampleSize = Math.min(65536, stat.size);
    const buffer = Buffer.alloc(sampleSize);
    fs.readSync(fd, buffer, 0, sampleSize, 0);
    return crypto
      .createHash('sha256')
      .update(buffer)
      .update(String(stat.size))
      .digest('hex')
      .slice(0, 24);
  } finally {
    fs.closeSync(fd);
  }
}

export async function checkBinary(bin: string): Promise<boolean> {
  try {
    await execFileAsync(bin, ['-version'], { timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

export async function probeMediaFile(
  filePath: string,
  cacheDir: string,
): Promise<UpsertMediaInput> {
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const baseName = path.basename(filePath, ext);
  const type = classifyExtension(ext) || 'audio';

  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  let probe: ProbeResult = {};
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
      { timeout: 15000, maxBuffer: 10 * 1024 * 1024 },
    );
    probe = JSON.parse(stdout) as ProbeResult;
  } catch {
    // Fallback metadata when ffprobe cannot read a malformed/exotic file
    probe = {};
  }

  const streams = probe.streams || [];
  const tags = normalizeTags(probe.format?.tags);
  const videoStream = streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const audioStreams = streams.filter((s) => s.codec_type === 'audio');
  const subtitleStreams = streams.filter((s) => s.codec_type === 'subtitle');
  const attachedPic = streams.find((s) => s.codec_type === 'video' && s.disposition?.attached_pic === 1);

  const primaryAudio = audioStreams[0];
  const resolvedType: MediaType = videoStream ? 'video' : type;

  const duration = Number(probe.format?.duration || 0) || 0;
  const bitrate = Number(probe.format?.bit_rate || primaryAudio?.bit_rate || 0) || 0;
  const sampleRate = Number(primaryAudio?.sample_rate || 44100) || 44100;
  const channels = Number(primaryAudio?.channels || 2) || 2;
  const fps = parseFrameRate(videoStream?.avg_frame_rate || videoStream?.r_frame_rate);

  const fileHash = computeQuickFileHash(filePath);

  // Extract artwork / generate video thumbnail asynchronously
  let artworkPath: string | null = null;
  const thumbFileName = `${fileHash}.jpg`;
  const thumbAbsolute = path.join(cacheDir, thumbFileName);

  if (fs.existsSync(thumbAbsolute)) {
    artworkPath = `/api/artwork/${thumbFileName}`;
  } else if (attachedPic) {
    try {
      await execFileAsync(
        'ffmpeg',
        ['-y', '-i', filePath, '-an', '-vcodec', 'mjpeg', '-vframes', '1', thumbAbsolute],
        { timeout: 10000 },
      );
      if (fs.existsSync(thumbAbsolute)) {
        artworkPath = `/api/artwork/${thumbFileName}`;
      }
    } catch {
      artworkPath = null;
    }
  } else if (resolvedType === 'video' && videoStream) {
    try {
      const seekPoint = duration > 6 ? String(Math.min(3, duration / 3)) : '0.5';
      await execFileAsync(
        'ffmpeg',
        ['-y', '-ss', seekPoint, '-i', filePath, '-vframes', '1', '-q:v', '3', '-vf', 'scale=640:-2', thumbAbsolute],
        { timeout: 12000 },
      );
      if (fs.existsSync(thumbAbsolute)) {
        artworkPath = `/api/artwork/${thumbFileName}`;
      }
    } catch {
      artworkPath = null;
    }
  }

  const audioTracks: AudioTrackInfo[] = audioStreams.map((s, idx) => {
    const sTags = normalizeTags(s.tags);
    return {
      index: idx,
      codec: (s.codec_name || 'unknown').toUpperCase(),
      language: sTags.language || 'und',
      title: sTags.title || `Audio Track ${idx + 1}`,
      channels: Number(s.channels || 2),
      sampleRate: Number(s.sample_rate || 44100),
      bitrate: Number(s.bit_rate || 0),
    };
  });

  const subtitleTracks: SubtitleTrackInfo[] = subtitleStreams.map((s, idx) => {
    const sTags = normalizeTags(s.tags);
    return {
      index: idx,
      streamIndex: s.index,
      label: sTags.title || `${(sTags.language || 'und').toUpperCase()} Subtitles`,
      language: sTags.language || 'und',
      format: s.codec_name || 'srt',
      external: false,
    };
  });

  const trackNumRaw = tags.track || tags.tracknumber || '0';
  const trackNumber = parseInt(String(trackNumRaw).split('/')[0], 10) || 0;
  const yearRaw = tags.date || tags.year || '';
  const yearMatch = String(yearRaw).match(/\d{4}/);
  const releaseYear = yearMatch ? parseInt(yearMatch[0], 10) : null;

  return {
    filePath,
    fileName: path.basename(filePath),
    type: resolvedType,
    title: tags.title || cleanTitleFromFilename(baseName),
    artist: tags.artist || tags.album_artist || (resolvedType === 'video' ? 'Carbon Cinema' : 'Unknown Artist'),
    album: tags.album || (resolvedType === 'video' ? 'Video Library' : 'Unknown Album'),
    genre: tags.genre || (resolvedType === 'video' ? 'Film & Video' : 'Electronic'),
    trackNumber,
    releaseYear,
    duration,
    format: ext.replace('.', '').toUpperCase() || (probe.format?.format_name || '').split(',')[0].toUpperCase(),
    audioCodec: (primaryAudio?.codec_name || 'unknown').toUpperCase(),
    videoCodec: videoStream?.codec_name ? videoStream.codec_name.toUpperCase() : null,
    width: videoStream?.width ? Number(videoStream.width) : null,
    height: videoStream?.height ? Number(videoStream.height) : null,
    fps,
    bitrate,
    sampleRate,
    channels,
    fileSize: stat.size,
    artworkPath,
    audioTracks,
    subtitleTracks,
    fileHash,
  };
}

function normalizeTags(raw?: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const [k, v] of Object.entries(raw)) {
    out[k.toLowerCase()] = v;
  }
  return out;
}

function parseFrameRate(rate?: string): number | null {
  if (!rate) return null;
  const [num, den] = rate.split('/').map(Number);
  if (!num || !den) return null;
  return Math.round((num / den) * 100) / 100;
}

function cleanTitleFromFilename(name: string): string {
  return name.replace(/^\d+[\s._-]+/, '').replace(/[_-]+/g, ' ').trim() || name;
}
