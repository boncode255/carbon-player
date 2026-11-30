export type MediaType = 'audio' | 'video';

export interface AudioTrackInfo {
  index: number;
  codec: string;
  language: string;
  title: string;
  channels: number;
  sampleRate: number;
  bitrate: number;
}

export interface SubtitleTrackInfo {
  index: number;
  streamIndex?: number;
  id?: number;
  label: string;
  language: string;
  format: string;
  external?: boolean;
  filePath?: string;
}

export interface MediaItem {
  id: number;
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
  missing: boolean;
  fileHash: string;
  playCount: number;
  lastPlayedAt: string | null;
  addedAt: string;
  isFavorite: boolean;
  watchedPosition: number;
}

export interface AlbumSummary {
  name: string;
  artist: string;
  releaseYear: number | null;
  artworkPath: string | null;
  trackCount: number;
  totalDuration: number;
  tracks: MediaItem[];
}

export interface ArtistSummary {
  name: string;
  artworkPath: string | null;
  totalSongs: number;
  albums: AlbumSummary[];
  tracks: MediaItem[];
}

export interface GenreSummary {
  name: string;
  trackCount: number;
  totalDuration: number;
}

export interface PlaylistItem {
  id: number;
  playlistId: number;
  mediaId: number;
  position: number;
  addedAt: string;
  media: MediaItem;
}

export interface Playlist {
  id: number;
  name: string;
  description: string;
  isSmart: boolean;
  smartKey?: string;
  createdAt: string;
  updatedAt: string;
  itemCount: number;
  coverPath: string | null;
  items?: PlaylistItem[];
}

export interface LibraryFolder {
  id: number;
  folderPath: string;
  mediaType: 'music' | 'video' | 'mixed';
  lastScannedAt: string | null;
  itemCount: number;
  available: boolean;
}

export interface LyricLine {
  time: number; // seconds, -1 for untimed
  text: string;
}

export interface LyricsRecord {
  mediaId: number;
  format: 'lrc' | 'plain';
  content: string;
  source: string;
  updatedAt: string;
}

export type EqPresetName =
  | 'Flat'
  | 'Rock'
  | 'Pop'
  | 'Jazz'
  | 'Classical'
  | 'Electronic'
  | 'Bass Boost'
  | 'Treble Boost'
  | 'Vocal'
  | 'Custom';

export interface AudioSettings {
  preset: EqPresetName;
  bands: number[]; // 10 bands: 31, 62, 125, 250, 500, 1k, 2k, 4k, 8k, 16k (-12 to +12 dB)
  preamp: number; // -12 to +12 dB
  replayGain: boolean;
  normalization: boolean;
  gapless: boolean;
  crossfadeSeconds: number;
  outputDeviceId: string;
  eqEnabled: boolean;
}

export interface SubtitleStyleSettings {
  fontSize: number;
  color: string;
  backgroundOpacity: number;
  delaySeconds: number;
}

export interface KeyboardShortcutsMap {
  playPause: string;
  openMedia: string;
  openFolder: string;
  search: string;
  seekBackward: string;
  seekForward: string;
  volumeUp: string;
  volumeDown: string;
  fullscreen: string;
  mute: string;
  next: string;
  previous: string;
  lyrics: string;
  equalizer: string;
}

export type PlayerSkin = 'classic' | 'carbon';

export interface AppSettings {
  general: {
    startPage: 'home' | 'music' | 'videos';
    resumePlaybackOnLaunch: boolean;
    rememberVideoPosition: boolean;
    defaultVolume: number;
  };
  appearance: {
    skin?: PlayerSkin;
    accentColor: string;
    compactDensity: boolean;
    showWaveform: boolean;
    defaultViewMode: 'grid' | 'list';
  };
  video: {
    defaultAspectRatio: 'auto' | '16:9' | '4:3' | '21:9' | 'fill';
    defaultSpeed: number;
    hardwareAcceleration: boolean;
    autoHideControlsMs: number;
  };
  subtitles: SubtitleStyleSettings;
  privacy: {
    enableOnlineMetadata: boolean;
    enableOnlineLyrics: boolean;
    recordPlaybackHistory: boolean;
  };
  shortcuts: KeyboardShortcutsMap;
}

export interface PlaybackHistoryItem {
  id: number;
  mediaId: number;
  playedAt: string;
  media: MediaItem;
}

export type NavSection =
  | 'home'
  | 'now-playing'
  | 'music'
  | 'videos'
  | 'albums'
  | 'artists'
  | 'genres'
  | 'queue'
  | 'playlists'
  | 'favorites'
  | 'recent'
  | 'equalizer'
  | 'settings'
  | 'video-player';

export type RepeatMode = 'off' | 'all' | 'one';

export interface EngineCapabilities {
  runtime: 'web' | 'electron';
  ffmpeg: boolean;
  ffprobe: boolean;
  mpv: boolean;
  sqlite: boolean;
  version: string;
  supportedAudioFormats: string[];
  supportedVideoFormats: string[];
}
