import type { EqPresetName, LyricLine } from '../types/media';

export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

export const EQ_FREQUENCY_LABELS = ['31', '62', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'] as const;

export const EQ_PRESETS: Record<EqPresetName, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  Rock: [4.5, 3.2, 1.5, -1.2, -2.0, 0.8, 2.5, 3.8, 4.2, 4.0],
  Pop: [-1.5, -0.5, 1.8, 3.4, 3.8, 2.2, -0.4, -1.0, 1.5, 2.5],
  Jazz: [3.0, 2.2, 1.0, 1.6, -1.4, -1.2, 0.6, 1.8, 2.8, 3.4],
  Classical: [3.6, 2.8, 1.6, 0.4, -0.6, -0.6, 0.4, 2.2, 3.4, 4.2],
  Electronic: [5.0, 4.2, 2.0, -0.8, -1.8, 0.8, 2.4, 3.5, 4.6, 5.2],
  'Bass Boost': [6.5, 5.5, 4.0, 2.0, 0.4, 0, 0, 0, 0, 0],
  'Treble Boost': [0, 0, 0, 0, 0, 0.8, 2.4, 4.2, 5.6, 6.2],
  Vocal: [-2.8, -2.0, -0.8, 1.5, 3.6, 4.4, 3.4, 1.6, -0.6, -1.2],
  Custom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
};

export const SUPPORTED_AUDIO_EXTENSIONS = [
  '.mp3', '.wav', '.flac', '.aac', '.m4a', '.ogg', '.opus',
  '.wma', '.aiff', '.aif', '.alac', '.ape', '.ac3', '.dts', '.amr', '.mid', '.midi',
];

export const SUPPORTED_VIDEO_EXTENSIONS = [
  '.mp4', '.mkv', '.avi', '.mov', '.wmv', '.webm', '.flv',
  '.mpeg', '.mpg', '.m4v', '.3gp', '.ts', '.mts', '.m2ts', '.vob', '.ogv', '.asf', '.divx',
];

export const SUPPORTED_SUBTITLE_EXTENSIONS = ['.srt', '.ass', '.ssa', '.sub', '.vtt'];

export const NATIVE_AUDIO_BROWSER_EXTS = new Set(['.mp3', '.wav', '.ogg', '.opus', '.m4a', '.aac', '.flac']);
export const NATIVE_VIDEO_BROWSER_EXTS = new Set(['.mp4', '.webm', '.m4v', '.ogv']);

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, i);
  return `${val >= 100 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
}

export function formatBitrate(bps: number | null | undefined): string {
  if (!bps || bps <= 0) return 'Unknown';
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(2)} Mbps`;
  return `${Math.round(bps / 1000)} kbps`;
}

export function parseLrc(content: string): { isSynced: boolean; lines: LyricLine[] } {
  if (!content || !content.trim()) {
    return { isSynced: false, lines: [] };
  }
  const rawLines = content.split(/\r?\n/);
  const timeRegex = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;
  const parsed: LyricLine[] = [];
  let hasSyncedTags = false;

  for (const raw of rawLines) {
    // Skip LRC metadata tags like [ar:...], [ti:...], [al:...], [by:...]
    if (/^\[(ar|ti|al|au|by|offset|re|ve|length):/i.test(raw.trim())) {
      continue;
    }
    const matches = [...raw.matchAll(timeRegex)];
    if (matches.length > 0) {
      hasSyncedTags = true;
      const text = raw.replace(timeRegex, '').trim();
      for (const m of matches) {
        const min = parseInt(m[1], 10);
        const sec = parseInt(m[2], 10);
        const fracStr = m[3] || '0';
        const frac = parseInt(fracStr.padEnd(3, '0').slice(0, 3), 10) / 1000;
        const time = min * 60 + sec + frac;
        if (text) {
          parsed.push({ time, text });
        }
      }
    } else if (raw.trim()) {
      parsed.push({ time: -1, text: raw.trim() });
    }
  }

  if (hasSyncedTags) {
    parsed.sort((a, b) => a.time - b.time);
    return { isSynced: true, lines: parsed };
  }
  return { isSynced: false, lines: parsed };
}

export function convertSubtitleToVtt(content: string, ext: string): string {
  const normalizedExt = ext.toLowerCase();
  if (normalizedExt === '.vtt' || content.trimStart().startsWith('WEBVTT')) {
    return content;
  }

  // SRT to VTT
  if (normalizedExt === '.srt' || /\d{2}:\d{2}:\d{2},\d{3}\s*-->\s*\d{2}:\d{2}:\d{2},\d{3}/.test(content)) {
    const body = content
      .replace(/^\uFEFF/, '')
      .replace(/\r\n/g, '\n')
      .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    return `WEBVTT\n\n${body}\n`;
  }

  // ASS / SSA to VTT
  if (normalizedExt === '.ass' || normalizedExt === '.ssa') {
    const lines = content.split(/\r?\n/);
    const cues: string[] = ['WEBVTT', ''];
    for (const line of lines) {
      if (line.startsWith('Dialogue:')) {
        const parts = line.slice(9).split(',');
        if (parts.length >= 10) {
          const start = assTimeToVtt(parts[1].trim());
          const end = assTimeToVtt(parts[2].trim());
          const text = parts
            .slice(9)
            .join(',')
            .replace(/\{[^}]*\}/g, '')
            .replace(/\\N/g, '\n')
            .replace(/\\n/g, '\n')
            .trim();
          if (text) {
            cues.push(`${start} --> ${end}`, text, '');
          }
        }
      }
    }
    return cues.join('\n');
  }

  // MicroDVD .sub ({start}{end}text assuming 25fps fallback)
  if (normalizedExt === '.sub') {
    const lines = content.split(/\r?\n/);
    const cues: string[] = ['WEBVTT', ''];
    for (const line of lines) {
      const m = line.match(/^\{(\d+)\}\{(\d+)\}(.+)$/);
      if (m) {
        const startSec = parseInt(m[1], 10) / 25;
        const endSec = parseInt(m[2], 10) / 25;
        cues.push(`${secToVttTime(startSec)} --> ${secToVttTime(endSec)}`, m[3].replace(/\|/g, '\n'), '');
      }
    }
    return cues.join('\n');
  }

  return `WEBVTT\n\n${content}`;
}

function assTimeToVtt(t: string): string {
  // h:mm:ss.cc -> hh:mm:ss.mmm
  const m = t.match(/^(\d+):(\d{2}):(\d{2})\.(\d{2})$/);
  if (!m) return '00:00:00.000';
  return `${m[1].padStart(2, '0')}:${m[2]}:${m[3]}.${m[4]}0`;
}

function secToVttTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function parsePlaylistFile(content: string, fileName: string): { entries: { path: string; title?: string }[] } {
  const ext = fileName.toLowerCase().split('.').pop() || '';
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/);
  const entries: { path: string; title?: string }[] = [];

  if (ext === 'pls') {
    const fileMap = new Map<string, string>();
    const titleMap = new Map<string, string>();
    for (const line of lines) {
      const f = line.match(/^File(\d+)=(.+)$/i);
      if (f) fileMap.set(f[1], f[2].trim());
      const t = line.match(/^Title(\d+)=(.+)$/i);
      if (t) titleMap.set(t[1], t[2].trim());
    }
    for (const [idx, path] of fileMap.entries()) {
      entries.push({ path, title: titleMap.get(idx) });
    }
    return { entries };
  }

  // M3U / M3U8
  let pendingTitle: string | undefined;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line === '#EXTM3U') continue;
    if (line.startsWith('#EXTINF:')) {
      const comma = line.indexOf(',');
      if (comma !== -1) pendingTitle = line.slice(comma + 1).trim();
      continue;
    }
    if (line.startsWith('#')) continue;
    entries.push({ path: line, title: pendingTitle });
    pendingTitle = undefined;
  }
  return { entries };
}

export function exportPlaylistContent(
  name: string,
  items: { filePath: string; title: string; artist: string; duration: number }[],
  format: 'm3u' | 'm3u8' | 'pls',
): string {
  if (format === 'pls') {
    const out = ['[playlist]', `X-Playlist-Name=${name}`];
    items.forEach((item, idx) => {
      const n = idx + 1;
      out.push(`File${n}=${item.filePath}`);
      out.push(`Title${n}=${item.artist ? `${item.artist} - ${item.title}` : item.title}`);
      out.push(`Length${n}=${Math.round(item.duration)}`);
    });
    out.push(`NumberOfEntries=${items.length}`, 'Version=2');
    return out.join('\n') + '\n';
  }

  const out = ['#EXTM3U', `#PLAYLIST:${name}`];
  for (const item of items) {
    const label = item.artist ? `${item.artist} - ${item.title}` : item.title;
    out.push(`#EXTINF:${Math.round(item.duration)},${label}`);
    out.push(item.filePath);
  }
  return out.join('\n') + '\n';
}
