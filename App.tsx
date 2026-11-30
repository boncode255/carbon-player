import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import carbonLogoBlue from './assets/images/carbon_logo_blue_1796032245525.jpg';
import { webAudioEngine } from './audio/webAudioEngine';
import { AlbumsView, ArtistsView, GenresView } from './components/AlbumsArtistsGenresViews';
import { ArtworkCover } from './components/ArtworkCover';
import { BottomPlayer } from './components/BottomPlayer';
import { ClassicBottomDock } from './components/ClassicBottomDock';
import { EqualizerView } from './components/EqualizerView';
import { HomeView } from './components/HomeView';
import {
  AddMediaModal,
  AddToPlaylistModal,
  EditMetadataModal,
  FileInfoModal,
  JumpToTimeModal,
  NetworkStreamModal,
} from './components/Modals';
import { MusicLibraryView } from './components/MusicLibraryView';
import { NowPlayingSplitView } from './components/NowPlayingSplitView';
import { PlaylistsView } from './components/PlaylistsView';
import { QueueView } from './components/QueueView';
import { SearchResultsView } from './components/SearchResultsView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { VideoPlayerScreen } from './components/VideoPlayerScreen';
import { VideosView } from './components/VideosView';
import { VlcMenuBar } from './components/VlcMenuBar';
import type {
  AlbumSummary,
  AppSettings,
  ArtistSummary,
  AudioSettings,
  EngineCapabilities,
  GenreSummary,
  LibraryFolder,
  MediaItem,
  MediaType,
  NavSection,
  PlaybackHistoryItem,
  PlayerSkin,
  Playlist,
  RepeatMode,
} from './types/media';
import { EQ_PRESETS, formatDuration } from './utils/formatters';

const INITIAL_AUDIO_SETTINGS: AudioSettings = {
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

const INITIAL_APP_SETTINGS: AppSettings = {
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

export default function App() {
  const [loading, setLoading] = useState(true);
  const [showLaunchSplash, setShowLaunchSplash] = useState(true);
  const [capabilities, setCapabilities] = useState<EngineCapabilities | null>(null);
  const [allMedia, setAllMedia] = useState<MediaItem[]>([]);
  const [folders, setFolders] = useState<LibraryFolder[]>([]);
  const [history, setHistory] = useState<PlaybackHistoryItem[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [duplicatesCount, setDuplicatesCount] = useState(0);

  const [audioSettings, setAudioSettings] = useState<AudioSettings>(INITIAL_AUDIO_SETTINGS);
  const [appSettings, setAppSettings] = useState<AppSettings>(INITIAL_APP_SETTINGS);

  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isScanning, setIsScanning] = useState(false);

  // Playback State
  const [queue, setQueue] = useState<MediaItem[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [selectedAudioTrack, setSelectedAudioTrack] = useState(0);
  const [selectedSubtitleTrack, setSelectedSubtitleTrack] = useState<number | null>(null);
  const [subtitleDelay, setSubtitleDelay] = useState(0);
  const [videoStartOffset, setVideoStartOffset] = useState(0);

  // Layout Panels
  const [borderlessVideo, setBorderlessVideo] = useState(false);
  const [classicSidebarOpen, setClassicSidebarOpen] = useState(false);
  const [audioOutputs, setAudioOutputs] = useState<MediaDeviceInfo[]>([]);

  // Modals & Notices
  const [addFolderModal, setAddFolderModal] = useState<'music' | 'video' | null>(null);
  const [networkStreamModal, setNetworkStreamModal] = useState(false);
  const [jumpToTimeModal, setJumpToTimeModal] = useState(false);
  const [editMetaItem, setEditMetaItem] = useState<MediaItem | null>(null);
  const [fileInfoItem, setFileInfoItem] = useState<MediaItem | null>(null);
  const [addToPlaylistItem, setAddToPlaylistItem] = useState<MediaItem | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [snapshotSignal, setSnapshotSignal] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const pendingResumeSeekRef = useRef<number | null>(null);
  const lastProgressSyncRef = useRef<number>(0);
  const dragDepthRef = useRef(0);

  const currentMedia = queueIndex >= 0 && queue[queueIndex] ? queue[queueIndex] : null;

  const refreshAllData = useCallback(async () => {
    const [libRes, plRes] = await Promise.all([fetch('/api/library'), fetch('/api/playlists')]);
    if (libRes.ok) {
      const lib = await libRes.json();
      setAllMedia(lib.items || []);
      setFolders(lib.folders || []);
      setHistory(lib.history || []);
      setDuplicatesCount(lib.duplicatesCount || 0);
    }
    if (plRes.ok) {
      const pl = await plRes.json();
      setPlaylists(pl.playlists || []);
    }
  }, []);

  useEffect(() => {
    const boot = async () => {
      try {
        const [healthRes, eqRes, settingsRes] = await Promise.all([
          fetch('/api/health'),
          fetch('/api/audio-settings'),
          fetch('/api/settings'),
        ]);
        if (healthRes.ok) setCapabilities(await healthRes.json());
        if (eqRes.ok) setAudioSettings(await eqRes.json());
        if (settingsRes.ok) {
          const loadedSettings = (await settingsRes.json()) as AppSettings;
          loadedSettings.appearance = {
            ...INITIAL_APP_SETTINGS.appearance,
            ...loadedSettings.appearance,
          };
          if (loadedSettings.appearance.accentColor === '#19D66B') {
            loadedSettings.appearance.accentColor = '#1677FF';
          }
          setAppSettings(loadedSettings);
          setVolume(loadedSettings.general.defaultVolume > 0 ? loadedSettings.general.defaultVolume : 0.8);
          setActiveSection(loadedSettings.general.startPage || 'home');
          setSubtitleDelay(loadedSettings.subtitles.delaySeconds || 0);
        }
        await refreshAllData();
      } catch (err) {
        setBannerError(err instanceof Error ? err.message : 'Failed to connect to CARBON PLAYER backend');
      } finally {
        setLoading(false);
      }
    };
    void boot();

    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((devices) => setAudioOutputs(devices.filter((d) => d.kind === 'audiooutput')))
        .catch(() => {});
    }
    const splashTimer = window.setTimeout(() => setShowLaunchSplash(false), 1100);
    return () => window.clearTimeout(splashTimer);
  }, [refreshAllData]);

  // Apply accent color token
  useEffect(() => {
    document.documentElement.style.setProperty('--carbon-accent', appSettings.appearance.accentColor || '#1677FF');
  }, [appSettings.appearance.accentColor]);

  // Keep queue items synced with fresh library state (favorites, metadata edits)
  useEffect(() => {
    if (allMedia.length === 0) return;
    setQueue((prev) =>
      prev.map((qItem) => allMedia.find((m) => m.id === qItem.id) || qItem),
    );
  }, [allMedia]);

  // Derived Library Collections
  const audioTracks = useMemo(() => allMedia.filter((m) => m.type === 'audio'), [allMedia]);
  const videos = useMemo(() => allMedia.filter((m) => m.type === 'video'), [allMedia]);
  const favorites = useMemo(() => allMedia.filter((m) => m.isFavorite), [allMedia]);

  const albums = useMemo<AlbumSummary[]>(() => {
    const map = new Map<string, AlbumSummary>();
    for (const item of audioTracks) {
      const key = `${item.album}__${item.artist}`;
      let entry = map.get(key);
      if (!entry) {
        entry = {
          name: item.album,
          artist: item.artist,
          releaseYear: item.releaseYear,
          artworkPath: item.artworkPath,
          trackCount: 0,
          totalDuration: 0,
          tracks: [],
        };
        map.set(key, entry);
      }
      entry.tracks.push(item);
      entry.trackCount += 1;
      entry.totalDuration += item.duration;
      if (!entry.artworkPath && item.artworkPath) entry.artworkPath = item.artworkPath;
    }
    for (const al of map.values()) {
      al.tracks.sort((a, b) => a.trackNumber - b.trackNumber || a.title.localeCompare(b.title));
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [audioTracks]);

  const artists = useMemo<ArtistSummary[]>(() => {
    const map = new Map<string, ArtistSummary>();
    for (const item of audioTracks) {
      let entry = map.get(item.artist);
      if (!entry) {
        entry = {
          name: item.artist,
          artworkPath: item.artworkPath,
          totalSongs: 0,
          albums: [],
          tracks: [],
        };
        map.set(item.artist, entry);
      }
      entry.tracks.push(item);
      entry.totalSongs += 1;
      if (!entry.artworkPath && item.artworkPath) entry.artworkPath = item.artworkPath;
    }
    for (const artist of map.values()) {
      artist.albums = albums.filter((al) => al.artist === artist.name);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [audioTracks, albums]);

  const genres = useMemo<GenreSummary[]>(() => {
    const map = new Map<string, GenreSummary>();
    for (const item of allMedia) {
      const gName = item.genre || 'Unknown';
      const existing = map.get(gName) || { name: gName, trackCount: 0, totalDuration: 0 };
      existing.trackCount += 1;
      existing.totalDuration += item.duration;
      map.set(gName, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.trackCount - a.trackCount);
  }, [allMedia]);

  // Stream URL builder (supports both local library media & external HTTP(S) network streams)
  const activeStreamUrl = useMemo(() => {
    if (!currentMedia) return '';
    if (currentMedia.id < 0 && /^https?:\/\//i.test(currentMedia.filePath)) {
      return currentMedia.filePath;
    }
    const params = new URLSearchParams();
    if (selectedAudioTrack > 0) params.set('audioTrack', String(selectedAudioTrack));
    if (videoStartOffset > 0) params.set('start', String(Math.floor(videoStartOffset)));
    const qs = params.toString();
    return `/api/media/${currentMedia.id}/stream${qs ? `?${qs}` : ''}`;
  }, [currentMedia?.id, currentMedia?.filePath, selectedAudioTrack, videoStartOffset]);

  const isExternalStream = Boolean(currentMedia && currentMedia.id < 0 && /^https?:\/\//i.test(currentMedia.filePath));

  // Sync Web Audio Engine & media element volume/boost/speed
  const activeMediaElement = currentMedia?.type === 'video' ? videoRef.current : audioRef.current;

  useEffect(() => {
    const el = activeMediaElement;
    if (!el) return;
    el.muted = isMuted;
    el.volume = isMuted ? 0 : Math.min(1, volume);
    webAudioEngine.setMasterBoost(isMuted ? 0 : volume > 1 ? volume : 1);
    el.playbackRate = playbackSpeed;
    void webAudioEngine.setOutputDevice(el, audioSettings.outputDeviceId);
  }, [activeMediaElement, volume, isMuted, playbackSpeed, audioSettings.outputDeviceId]);

  useEffect(() => {
    webAudioEngine.applySettings(audioSettings);
  }, [audioSettings]);

  const persistProgress = useCallback(
    async (mediaId: number, pos: number, dur: number, markPlayed: boolean) => {
      if (mediaId < 0) return;
      try {
        await fetch(`/api/media/${mediaId}/progress`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ positionSeconds: pos, durationSeconds: dur, markPlayed }),
        });
      } catch {
        // Non-fatal
      }
    },
    [],
  );

  // Play specific media item
  const playMedia = useCallback(
    (item: MediaItem, newQueue?: MediaItem[]) => {
      if (item.missing) {
        setBannerError(`"${item.title}" cannot be played because its source file is unavailable.`);
        return;
      }
      // Unlock Web Audio synchronously inside the user gesture so sound is never blocked
      webAudioEngine.unlock();
      setBannerError(null);

      // Pause the opposite element
      if (item.type === 'audio' && videoRef.current) {
        videoRef.current.pause();
      } else if (item.type === 'video' && audioRef.current) {
        audioRef.current.pause();
      }

      const targetQueue = newQueue && newQueue.length > 0 ? newQueue : queue.length > 0 ? queue : [item];
      let idx = targetQueue.findIndex((q) => q.id === item.id);
      if (idx === -1) {
        setQueue([item, ...targetQueue]);
        idx = 0;
      } else {
        setQueue(targetQueue);
      }

      setQueueIndex(idx);
      setSelectedAudioTrack(0);
      setVideoStartOffset(0);
      setSelectedSubtitleTrack(item.type === 'video' && item.subtitleTracks.length > 0 ? 0 : null);
      setPlaybackSpeed(item.type === 'video' ? appSettings.video.defaultSpeed : 1);

      const resumePos =
        item.type === 'video' &&
        appSettings.general.rememberVideoPosition &&
        item.watchedPosition > 1 &&
        item.watchedPosition < item.duration - 2
          ? item.watchedPosition
          : 0;
      pendingResumeSeekRef.current = resumePos > 0 ? resumePos : null;

      setCurrentTime(resumePos);
      setDuration(item.duration || 0);
      setIsPlaying(true);

      if (item.type === 'video') {
        setActiveSection('video-player');
      }

      if (item.id >= 0) {
        void persistProgress(item.id, resumePos, item.duration, true).then(() => refreshAllData());
      }
    },
    [queue, appSettings.general.rememberVideoPosition, appSettings.video.defaultSpeed, persistProgress, refreshAllData],
  );

  const handleOpenNetworkStream = useCallback(
    (url: string, title: string, mediaType: MediaType) => {
      const streamItem: MediaItem = {
        id: -Date.now(),
        filePath: url,
        fileName: title,
        type: mediaType,
        title,
        artist: 'Network Stream',
        album: new URL(url).hostname,
        genre: 'Stream',
        trackNumber: 0,
        releaseYear: null,
        duration: 0,
        format: url.split('.').pop()?.split('?')[0]?.toUpperCase().slice(0, 6) || 'STREAM',
        audioCodec: 'Network',
        videoCodec: mediaType === 'video' ? 'Network' : null,
        width: null,
        height: null,
        fps: null,
        bitrate: 0,
        sampleRate: 48000,
        channels: 2,
        fileSize: 0,
        artworkPath: null,
        audioTracks: [],
        subtitleTracks: [],
        missing: false,
        fileHash: 'stream',
        playCount: 0,
        lastPlayedAt: null,
        addedAt: new Date().toISOString(),
        isFavorite: false,
        watchedPosition: 0,
      };
      playMedia(streamItem, [streamItem]);
    },
    [playMedia],
  );

  const shufflePlay = useCallback(
    (items: MediaItem[]) => {
      if (items.length === 0) return;
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      setShuffle(true);
      playMedia(copy[0], copy);
    },
    [playMedia],
  );

  // Trigger native HTMLMediaElement play/pause when source or isPlaying updates
  useEffect(() => {
    if (!currentMedia) return;
    const el = currentMedia.type === 'video' ? videoRef.current : audioRef.current;
    if (!el || !activeStreamUrl) return;

    const onLoadedMeta = () => {
      if (pendingResumeSeekRef.current !== null && el.seekable.length > 0) {
        el.currentTime = pendingResumeSeekRef.current;
        pendingResumeSeekRef.current = null;
      }
      setDuration(Number.isFinite(el.duration) && el.duration > 0 ? el.duration : currentMedia.duration);
      el.muted = isMuted;
      el.volume = isMuted ? 0 : Math.min(1, volume);
      el.playbackRate = playbackSpeed;
      if (!isExternalStream) {
        webAudioEngine.attachElement(el, audioSettings);
        webAudioEngine.setMasterBoost(isMuted ? 0 : volume > 1 ? volume : 1);
      }
      if (isPlaying) {
        el.play().catch(() => setIsPlaying(false));
      }
    };

    const onTimeUpdate = () => {
      const t = (el.currentTime || 0) + videoStartOffset;
      setCurrentTime(t);
      const now = Date.now();
      if (currentMedia.id >= 0 && now - lastProgressSyncRef.current > 5000) {
        lastProgressSyncRef.current = now;
        void persistProgress(currentMedia.id, t, currentMedia.duration, false);
      }
    };

    const onEnded = () => {
      if (repeatMode === 'one') {
        el.currentTime = 0;
        void el.play();
        return;
      }
      handleNextTrack();
    };

    el.addEventListener('loadedmetadata', onLoadedMeta);
    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('ended', onEnded);

    return () => {
      el.removeEventListener('loadedmetadata', onLoadedMeta);
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('ended', onEnded);
    };
  }, [currentMedia?.id, activeStreamUrl, repeatMode, videoStartOffset, isExternalStream]);

  useEffect(() => {
    if (!currentMedia) return;
    const el = currentMedia.type === 'video' ? videoRef.current : audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.muted = isMuted;
      el.volume = isMuted ? 0 : Math.min(1, volume);
      if (!isExternalStream) {
        webAudioEngine.attachElement(el, audioSettings);
        webAudioEngine.resume();
        webAudioEngine.setMasterBoost(isMuted ? 0 : volume > 1 ? volume : 1);
      }
      el.play().catch(() => {});
    } else {
      el.pause();
      if (currentMedia.id >= 0) {
        void persistProgress(currentMedia.id, currentTime, currentMedia.duration, false);
      }
    }
  }, [isPlaying, currentMedia?.id, isExternalStream]);

  const handleTogglePlay = useCallback(() => {
    webAudioEngine.unlock();
    if (!currentMedia) {
      if (allMedia.length > 0) playMedia(allMedia[0], allMedia);
      return;
    }
    setIsPlaying((p) => !p);
  }, [currentMedia, allMedia, playMedia]);

  const handleNextTrack = useCallback(() => {
    if (queue.length === 0) return;
    if (shuffle && queue.length > 1) {
      let nextIdx = Math.floor(Math.random() * queue.length);
      if (nextIdx === queueIndex) nextIdx = (queueIndex + 1) % queue.length;
      playMedia(queue[nextIdx], queue);
      return;
    }
    const nextIdx = queueIndex + 1;
    if (nextIdx < queue.length) {
      playMedia(queue[nextIdx], queue);
    } else if (repeatMode === 'all') {
      playMedia(queue[0], queue);
    } else {
      setIsPlaying(false);
    }
  }, [queue, queueIndex, shuffle, repeatMode, playMedia]);

  const handlePrevTrack = useCallback(() => {
    if (queue.length === 0) return;
    if (currentTime > 4) {
      handleSeek(0);
      return;
    }
    const prevIdx = queueIndex - 1;
    if (prevIdx >= 0) {
      playMedia(queue[prevIdx], queue);
    } else if (repeatMode === 'all') {
      playMedia(queue[queue.length - 1], queue);
    }
  }, [queue, queueIndex, currentTime, repeatMode, playMedia]);

  const handleSeek = useCallback(
    (time: number) => {
      if (!currentMedia) return;
      const el = currentMedia.type === 'video' ? videoRef.current : audioRef.current;
      if (!el) return;
      const clamped = Math.max(0, Math.min(duration || currentMedia.duration, time));
      if (videoStartOffset > 0 || selectedAudioTrack > 0) {
        setVideoStartOffset(clamped);
        setCurrentTime(clamped);
        return;
      }
      el.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [currentMedia, duration, videoStartOffset, selectedAudioTrack],
  );

  const handleStopPlayback = useCallback(() => {
    if (!currentMedia) return;
    const el = currentMedia.type === 'video' ? videoRef.current : audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentTime(0);
  }, [currentMedia]);

  // Global Keyboard Shortcuts (never intercepting text inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setAddFolderModal(e.shiftKey ? 'video' : 'music');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNetworkStreamModal(true);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't' && currentMedia) {
        e.preventDefault();
        setJumpToTimeModal(true);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i' && currentMedia) {
        e.preventDefault();
        setFileInfoItem(currentMedia);
        return;
      }

      if (isInput) return;

      const key = e.key;
      if (key === ' ') {
        e.preventDefault();
        handleTogglePlay();
      } else if (key === 'ArrowRight') {
        e.preventDefault();
        handleSeek(currentTime + 5);
      } else if (key === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(currentTime - 5);
      } else if (key === 'ArrowUp') {
        e.preventDefault();
        setVolume((v) => Math.min(1.5, Number((v + 0.05).toFixed(2))));
        setIsMuted(false);
      } else if (key === 'ArrowDown') {
        e.preventDefault();
        setVolume((v) => Math.max(0, Number((v - 0.05).toFixed(2))));
      } else if (key.toLowerCase() === 'm') {
        setIsMuted((m) => {
          const next = !m;
          if (!next && volume === 0) setVolume(0.8);
          return next;
        });
      } else if (key.toLowerCase() === 'n') {
        handleNextTrack();
      } else if (key.toLowerCase() === 'p') {
        handlePrevTrack();
      } else if (key.toLowerCase() === 'e') {
        setActiveSection((s) => (s === 'equalizer' ? 'home' : 'equalizer'));
      } else if (key === '[' && currentMedia?.type === 'audio') {
        setPlaybackSpeed((s) => Math.max(0.25, Number((s - 0.1).toFixed(2))));
      } else if (key === ']' && currentMedia?.type === 'audio') {
        setPlaybackSpeed((s) => Math.min(2, Number((s + 0.1).toFixed(2))));
      } else if (key === '=' && currentMedia?.type === 'audio') {
        setPlaybackSpeed(1);
      } else if (key === 'Escape' && activeSection === 'now-playing') {
        setActiveSection('home');
      } else if (key.toLowerCase() === 'f' && currentMedia?.type === 'video') {
        setActiveSection('video-player');
        if (!document.fullscreenElement) {
          videoRef.current?.parentElement?.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleSeek, handleNextTrack, handlePrevTrack, currentTime, currentMedia, activeSection]);

  // API Mutations
  const handleToggleFavorite = async (id: number) => {
    const res = await fetch(`/api/favorites/${id}/toggle`, { method: 'POST' });
    if (res.ok) await refreshAllData();
  };

  const handleSaveAudioSettings = async (next: AudioSettings) => {
    setAudioSettings(next);
    await fetch('/api/audio-settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
  };

  const handleSaveAppSettings = async (next: AppSettings) => {
    setAppSettings(next);
    await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
  };

  const handleRefreshLibrary = async () => {
    setIsScanning(true);
    try {
      await fetch('/api/library/rescan', { method: 'POST' });
      await refreshAllData();
    } finally {
      setIsScanning(false);
    }
  };

  const handleScanFolder = async (folderPath: string, type: 'music' | 'video') => {
    const res = await fetch('/api/library/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderPath, mediaType: type }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to scan folder');
    }
    await refreshAllData();
  };

  const handleUploadFiles = async (files: FileList) => {
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append('files', f));
    const res = await fetch('/api/library/upload', { method: 'POST', body: fd });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to upload files');
    }
    const data = await res.json();
    await refreshAllData();
    if (data.imported?.[0]) {
      playMedia(data.imported[0], data.imported);
    }
  };

  const handleUpdateMetadata = async (
    id: number,
    patch: { title: string; artist: string; album: string; genre: string; trackNumber: number; releaseYear: number | null },
  ) => {
    await fetch(`/api/media/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    await refreshAllData();
  };

  const handleDeleteMedia = async (id: number) => {
    await fetch(`/api/media/${id}`, { method: 'DELETE' });
    setQueue((prev) => prev.filter((q) => q.id !== id));
    await refreshAllData();
  };

  const handleUploadSubtitle = async (mediaId: number, file: File) => {
    const fd = new FormData();
    fd.append('subtitle', file);
    fd.append('label', file.name.replace(/\.[^.]+$/, ''));
    const res = await fetch(`/api/media/${mediaId}/subtitles`, { method: 'POST', body: fd });
    if (res.ok) {
      const data = await res.json();
      await refreshAllData();
      if (data.media?.subtitleTracks?.length) {
        setSelectedSubtitleTrack(data.media.subtitleTracks.length - 1);
      }
    }
  };

  const handleCreatePlaylist = async (name: string, description = '') => {
    const res = await fetch('/api/playlists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description }),
    });
    if (res.ok) {
      const data = await res.json();
      await refreshAllData();
      setSelectedPlaylistId(data.playlist.id);
    }
  };

  const handleImportPlaylistFile = async (file: File) => {
    const content = await file.text();
    const res = await fetch('/api/playlists/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: file.name, content }),
    });
    if (res.ok) {
      const data = await res.json();
      await refreshAllData();
      if (data.playlist) setSelectedPlaylistId(data.playlist.id);
    }
  };

  const handleUploadFileArray = async (files: File[]) => {
    if (files.length === 0) return;
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    const res = await fetch('/api/library/upload', { method: 'POST', body: fd });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to upload files');
    }
    const data = await res.json();
    await refreshAllData();
    if (data.imported?.[0]) {
      playMedia(data.imported[0], data.imported);
    }
  };

  const handleDropFiles = async (fileList: FileList) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    const subRegex = /\.(srt|ass|ssa|sub|vtt)$/i;
    const subtitleFiles = files.filter((f) => subRegex.test(f.name));
    const mediaFiles = files.filter((f) => !subRegex.test(f.name));

    if (subtitleFiles.length > 0 && currentMedia?.type === 'video' && currentMedia.id >= 0) {
      for (const subFile of subtitleFiles) {
        await handleUploadSubtitle(currentMedia.id, subFile);
      }
      setActiveSection('video-player');
    }
    if (mediaFiles.length > 0) {
      try {
        await handleUploadFileArray(mediaFiles);
      } catch (err) {
        setBannerError(err instanceof Error ? err.message : 'Failed to import dropped files');
      }
    }
  };

  const skin: PlayerSkin = appSettings.appearance.skin || 'classic';
  const handleChangeSkin = (nextSkin: PlayerSkin) => {
    void handleSaveAppSettings({
      ...appSettings,
      appearance: {
        ...appSettings.appearance,
        skin: nextSkin,
      },
    });
  };

  const isSplitNowPlaying = activeSection === 'now-playing';
  const showMenuBar = !isSplitNowPlaying && !(activeSection === 'video-player' && borderlessVideo);
  const showSidebar =
    !isSplitNowPlaying &&
    !(activeSection === 'video-player' && borderlessVideo) &&
    (skin === 'carbon' || classicSidebarOpen);
  const showBottomPlayer = !isSplitNowPlaying && activeSection !== 'video-player';

  const activeAudioOutputLabel = useMemo(() => {
    const match = audioOutputs.find((d) => d.deviceId === audioSettings.outputDeviceId);
    return match?.label || 'System Audio Output';
  }, [audioOutputs, audioSettings.outputDeviceId]);

  return (
    <div
      className="h-screen w-screen flex flex-col bg-[#08090C] text-white overflow-hidden relative"
      onDragEnter={(e) => {
        if (!e.dataTransfer?.types?.includes('Files')) return;
        e.preventDefault();
        dragDepthRef.current += 1;
        setIsDragOver(true);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer?.types?.includes('Files')) return;
        e.preventDefault();
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer?.types?.includes('Files')) return;
        e.preventDefault();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepthRef.current = 0;
        setIsDragOver(false);
        if (e.dataTransfer?.files?.length) {
          void handleDropFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Hidden persistent audio element */}
      <audio
        ref={audioRef}
        src={currentMedia?.type === 'audio' ? activeStreamUrl : undefined}
        muted={isMuted}
        onPlay={() => webAudioEngine.unlock()}
        crossOrigin={isExternalStream ? undefined : 'anonymous'}
      />

      {/* VLC-Style Compact Desktop Menu Bar */}
      {showMenuBar && (
        <VlcMenuBar
          skin={skin}
          sidebarOpen={showSidebar}
          currentMedia={currentMedia}
          isPlaying={isPlaying}
          isMuted={isMuted}
          volume={volume}
          playbackSpeed={playbackSpeed}
          subtitlesEnabled={selectedSubtitleTrack !== null}
          borderlessVideo={borderlessVideo}
          activeSection={activeSection}
          onChangeSkin={handleChangeSkin}
          onToggleSidebar={() => setClassicSidebarOpen((o) => !o)}
          onOpenFiles={(t) => setAddFolderModal(t)}
          onOpenNetworkStream={() => setNetworkStreamModal(true)}
          onOpenJumpToTime={() => setJumpToTimeModal(true)}
          onTogglePlay={handleTogglePlay}
          onStop={handleStopPlayback}
          onPrev={handlePrevTrack}
          onNext={handleNextTrack}
          onSpeedChange={(spd) => setPlaybackSpeed(spd)}
          onVolumeStep={(delta) => {
            setVolume((v) => Math.max(0, Math.min(1.5, Number((v + delta).toFixed(2)))));
            setIsMuted(false);
          }}
          onToggleMute={() =>
            setIsMuted((m) => {
              const next = !m;
              if (!next && volume === 0) setVolume(0.8);
              return next;
            })
          }
          onOpenEqualizer={() => setActiveSection('equalizer')}
          onToggleSubtitles={() => {
            if (!currentMedia) return;
            if (selectedSubtitleTrack !== null) setSelectedSubtitleTrack(null);
            else if (currentMedia.subtitleTracks.length > 0) setSelectedSubtitleTrack(0);
          }}
          onOpenVideoPlayer={() => setActiveSection('video-player')}
          onToggleFullscreen={() => {
            if (currentMedia?.type !== 'video') return;
            setActiveSection('video-player');
            if (!document.fullscreenElement) {
              videoRef.current?.parentElement?.requestFullscreen?.().catch(() => {});
            } else {
              document.exitFullscreen?.().catch(() => {});
            }
          }}
          onToggleBorderless={() => setBorderlessVideo((b) => !b)}
          onTakeSnapshot={() => setSnapshotSignal((s) => s + 1)}
          onOpenMediaInfo={() => currentMedia && setFileInfoItem(currentMedia)}
          onNavigate={(sec) => {
            setSearchQuery('');
            setActiveSection(sec);
            if (skin === 'classic' && sec !== 'home' && sec !== 'video-player' && sec !== 'now-playing') {
              setClassicSidebarOpen(true);
            }
          }}
          onFocusSearch={() => {
            if (skin === 'classic') setClassicSidebarOpen(true);
            setTimeout(() => searchInputRef.current?.focus(), 0);
          }}
          onOpenAbout={() => setActiveSection('settings')}
        />
      )}

      {/* Main 3-Column Desktop Shell */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {showSidebar && (
          <Sidebar
            activeSection={activeSection}
            onNavigate={(sec) => {
              setSearchQuery('');
              setActiveSection(sec);
            }}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchInputRef={searchInputRef}
            queueCount={queue.length}
            playlists={playlists}
            selectedPlaylistId={selectedPlaylistId}
            onSelectPlaylist={(id) => setSelectedPlaylistId(id)}
            onCreatePlaylist={() => {
              setSearchQuery('');
              setActiveSection('playlists');
            }}
            onOpenAddFolder={(type) => setAddFolderModal(type)}
            onRefreshLibrary={() => void handleRefreshLibrary()}
            isScanning={isScanning}
          />
        )}

        {/* Center Workspace */}
        <main className="flex-1 min-w-0 bg-[#08090C] overflow-y-auto relative">
          {bannerError && (
            <div className="mx-6 mt-4 px-4 py-2.5 rounded-lg bg-red-950/60 border border-red-700/50 text-xs text-red-200 flex items-center justify-between">
              <span>{bannerError}</span>
              <button type="button" onClick={() => setBannerError(null)} className="underline ml-4">
                Dismiss
              </button>
            </div>
          )}

          {/* Persistent Cinema Viewport (Video playback OR Audio Visualizer Stage matching sleek black/blue aesthetic) */}
          {currentMedia && (
            <div className={activeSection === 'video-player' ? 'h-full w-full' : 'hidden'}>
              <VideoPlayerScreen
                skin={skin}
                video={currentMedia}
                videoRef={videoRef}
                streamUrl={activeStreamUrl}
                isPlaying={isPlaying}
                currentTime={currentTime}
                duration={duration}
                volume={volume}
                isMuted={isMuted}
                shuffle={shuffle}
                repeatMode={repeatMode}
                playbackSpeed={playbackSpeed}
                selectedAudioTrack={selectedAudioTrack}
                selectedSubtitleTrack={selectedSubtitleTrack}
                subtitleDelay={subtitleDelay}
                borderlessMode={borderlessVideo}
                settings={appSettings}
                snapshotSignal={snapshotSignal}
                onTogglePlay={handleTogglePlay}
                onStop={handleStopPlayback}
                onSeek={handleSeek}
                onPrev={handlePrevTrack}
                onNext={handleNextTrack}
                onVolumeChange={(v) => {
                  setVolume(v);
                  setIsMuted(false);
                }}
                onToggleMute={() =>
                  setIsMuted((m) => {
                    const next = !m;
                    if (!next && volume === 0) setVolume(0.8);
                    return next;
                  })
                }
                onToggleShuffle={() => setShuffle((s) => !s)}
                onCycleRepeat={() =>
                  setRepeatMode((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
                }
                onSpeedChange={(spd) => setPlaybackSpeed(spd)}
                onAudioTrackChange={(trackIdx) => {
                  setVideoStartOffset(currentTime);
                  setSelectedAudioTrack(trackIdx);
                }}
                onSubtitleTrackChange={(idx) => setSelectedSubtitleTrack(idx)}
                onSubtitleDelayChange={(d) => setSubtitleDelay(d)}
                onSubtitleStyleChange={(patch) =>
                  void handleSaveAppSettings({
                    ...appSettings,
                    subtitles: { ...appSettings.subtitles, ...patch },
                  })
                }
                onUploadSubtitle={handleUploadSubtitle}
                onToggleBorderless={() => setBorderlessVideo((b) => !b)}
                onBackToLibrary={() => {
                  setBorderlessVideo(false);
                  setActiveSection(currentMedia.type === 'video' ? 'videos' : 'music');
                }}
                onOpenEqualizer={() => {
                  setClassicSidebarOpen(true);
                  setActiveSection('equalizer');
                }}
                onOpenQueue={() => {
                  setClassicSidebarOpen(true);
                  setActiveSection(queue.length > 0 ? 'queue' : 'music');
                }}
              />
            </div>
          )}

          {loading ? (
            <div className="h-full w-full bg-[#000000] flex flex-col items-center justify-center gap-4 select-none">
              <img
                src={carbonLogoBlue}
                alt="CARBON PLAYER"
                className="w-36 h-36 rounded-full object-cover bg-black shadow-[0_0_44px_rgba(22,119,255,0.52)] ring-1 ring-[#38BDF8]/40 animate-pulse"
              />
              <span className="text-xs font-semibold tracking-[0.22em] text-[#94A3B8]">
                CARBON PLAYER
              </span>
            </div>
          ) : searchQuery.trim() ? (
            <SearchResultsView
              query={searchQuery}
              allMedia={allMedia}
              albums={albums}
              artists={artists}
              currentMediaId={currentMedia?.id ?? null}
              onPlayMedia={playMedia}
            />
          ) : activeSection === 'now-playing' ? (
            <NowPlayingSplitView
              media={currentMedia || audioTracks[0] || null}
              queue={queue.length > 0 ? queue : audioTracks}
              queueIndex={queue.length > 0 ? queueIndex : audioTracks.length > 0 ? 0 : -1}
              isPlaying={isPlaying}
              currentTime={currentTime}
              duration={duration || currentMedia?.duration || audioTracks[0]?.duration || 0}
              volume={volume}
              isMuted={isMuted}
              shuffle={shuffle}
              repeatMode={repeatMode}
              audioOutputLabel={activeAudioOutputLabel}
              onBackToLibrary={() => setActiveSection('home')}
              onTogglePlay={() => {
                if (!currentMedia && audioTracks[0]) {
                  playMedia(audioTracks[0], audioTracks);
                  return;
                }
                handleTogglePlay();
              }}
              onPrev={handlePrevTrack}
              onNext={handleNextTrack}
              onSeek={handleSeek}
              onVolumeChange={(v) => {
                setVolume(v);
                setIsMuted(false);
              }}
              onToggleMute={() =>
                setIsMuted((m) => {
                  const next = !m;
                  if (!next && volume === 0) setVolume(0.8);
                  return next;
                })
              }
              onToggleShuffle={() => setShuffle((s) => !s)}
              onCycleRepeat={() =>
                setRepeatMode((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
              }
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
              onPlayQueueItem={(idx) => {
                const targetList = queue.length > 0 ? queue : audioTracks;
                if (targetList[idx]) playMedia(targetList[idx], targetList);
              }}
              onMoveQueueItem={(from, to) => {
                setQueue((prev) => {
                  const base = prev.length > 0 ? [...prev] : [...audioTracks];
                  if (to < 0 || to >= base.length) return base;
                  const [moved] = base.splice(from, 1);
                  base.splice(to, 0, moved);
                  return base;
                });
              }}
              onOpenFileInfo={setFileInfoItem}
              onOpenEqualizer={() => setActiveSection('equalizer')}
              onOpenCinemaVisualizer={() => setActiveSection('video-player')}
            />
          ) : activeSection === 'home' ? (
            <HomeView
              skin={skin}
              allMedia={allMedia}
              history={history}
              albums={albums}
              playlists={playlists}
              currentMediaId={currentMedia?.id ?? null}
              onPlayMedia={playMedia}
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
              onNavigate={setActiveSection}
              onSelectPlaylist={setSelectedPlaylistId}
              onOpenAddFolder={(t) => setAddFolderModal(t)}
              onToggleSidebar={() => setClassicSidebarOpen((o) => !o)}
            />
          ) : activeSection === 'music' ? (
            <MusicLibraryView
              tracks={audioTracks}
              currentMediaId={currentMedia?.id ?? null}
              isPlaying={isPlaying}
              onPlayMedia={playMedia}
              onShufflePlay={shufflePlay}
              onAddToQueue={(item) => setQueue((prev) => [...prev, item])}
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
              onOpenAddToPlaylist={setAddToPlaylistItem}
              onOpenEditMetadata={setEditMetaItem}
              onOpenFileInfo={setFileInfoItem}
              onDeleteMedia={(id) => void handleDeleteMedia(id)}
              onOpenAddFolder={() => setAddFolderModal('music')}
            />
          ) : activeSection === 'videos' ? (
            <VideosView
              videos={videos}
              currentMediaId={currentMedia?.id ?? null}
              onPlayVideo={playMedia}
              onAddToQueue={(item) => setQueue((prev) => [...prev, item])}
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
              onOpenEditMetadata={setEditMetaItem}
              onOpenFileInfo={setFileInfoItem}
              onDeleteMedia={(id) => void handleDeleteMedia(id)}
              onOpenAddFolder={() => setAddFolderModal('video')}
            />
          ) : activeSection === 'albums' ? (
            <AlbumsView
              albums={albums}
              currentMediaId={currentMedia?.id ?? null}
              onPlayMedia={playMedia}
              onShufflePlay={shufflePlay}
            />
          ) : activeSection === 'artists' ? (
            <ArtistsView
              artists={artists}
              currentMediaId={currentMedia?.id ?? null}
              onPlayMedia={playMedia}
              onShufflePlay={shufflePlay}
            />
          ) : activeSection === 'genres' ? (
            <GenresView
              genres={genres}
              allMedia={allMedia}
              currentMediaId={currentMedia?.id ?? null}
              onPlayMedia={playMedia}
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
            />
          ) : activeSection === 'queue' ? (
            <QueueView
              queue={queue}
              currentIndex={queueIndex}
              onPlayAtIndex={(idx) => queue[idx] && playMedia(queue[idx], queue)}
              onMoveItem={(from, to) => {
                setQueue((prev) => {
                  if (to < 0 || to >= prev.length) return prev;
                  const copy = [...prev];
                  const [moved] = copy.splice(from, 1);
                  copy.splice(to, 0, moved);
                  return copy;
                });
              }}
              onRemoveAtIndex={(idx) => setQueue((prev) => prev.filter((_, i) => i !== idx))}
              onShuffleQueue={() => {
                if (queueIndex < 0) return;
                const head = queue.slice(0, queueIndex + 1);
                const tail = queue.slice(queueIndex + 1);
                for (let i = tail.length - 1; i > 0; i--) {
                  const j = Math.floor(Math.random() * (i + 1));
                  [tail[i], tail[j]] = [tail[j], tail[i]];
                }
                setQueue([...head, ...tail]);
              }}
              onClearUpcoming={() => setQueue((prev) => (queueIndex >= 0 ? prev.slice(0, queueIndex + 1) : []))}
              onSaveAsPlaylist={async () => {
                const res = await fetch('/api/playlists', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ name: `Queue ${new Date().toLocaleTimeString()}`, description: 'Saved from Play Queue' }),
                });
                if (res.ok) {
                  const data = await res.json();
                  for (const item of queue) {
                    await fetch(`/api/playlists/${data.playlist.id}/items`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ mediaId: item.id }),
                    });
                  }
                  await refreshAllData();
                  setSelectedPlaylistId(data.playlist.id);
                  setActiveSection('playlists');
                }
              }}
            />
          ) : activeSection === 'playlists' ? (
            <PlaylistsView
              playlists={playlists}
              selectedPlaylistId={selectedPlaylistId}
              onSelectPlaylist={setSelectedPlaylistId}
              currentMediaId={currentMedia?.id ?? null}
              onPlayMedia={playMedia}
              onShufflePlay={shufflePlay}
              onCreatePlaylist={handleCreatePlaylist}
              onRenamePlaylist={async (id, name) => {
                await fetch(`/api/playlists/${id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ name }),
                });
                await refreshAllData();
              }}
              onDeletePlaylist={async (id) => {
                await fetch(`/api/playlists/${id}`, { method: 'DELETE' });
                setSelectedPlaylistId(null);
                await refreshAllData();
              }}
              onRemoveItem={async (pid, itemId) => {
                await fetch(`/api/playlists/${pid}/items/${itemId}`, { method: 'DELETE' });
                await refreshAllData();
              }}
              onReorderItems={async (pid, orderedItemIds) => {
                await fetch(`/api/playlists/${pid}/reorder`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ orderedItemIds }),
                });
                await refreshAllData();
              }}
              onImportPlaylistFile={handleImportPlaylistFile}
            />
          ) : activeSection === 'favorites' ? (
            <MusicLibraryView
              title="Favorites"
              tracks={favorites}
              currentMediaId={currentMedia?.id ?? null}
              isPlaying={isPlaying}
              onPlayMedia={playMedia}
              onShufflePlay={shufflePlay}
              onAddToQueue={(item) => setQueue((prev) => [...prev, item])}
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
              onOpenAddToPlaylist={setAddToPlaylistItem}
              onOpenEditMetadata={setEditMetaItem}
              onOpenFileInfo={setFileInfoItem}
              onDeleteMedia={(id) => void handleDeleteMedia(id)}
              onOpenAddFolder={() => setAddFolderModal('music')}
            />
          ) : activeSection === 'recent' ? (
            <div className="p-6 max-w-[1200px] mx-auto space-y-5">
              <div>
                <h1 className="text-2xl font-bold text-white">Recently Played</h1>
                <div className="text-xs text-[#AAAAAA] mt-1 font-mono-tabular">
                  {history.length} playback events recorded
                </div>
              </div>
              {history.length === 0 ? (
                <div className="py-14 text-center bg-[#191919] border border-[#303030] rounded-xl text-sm text-[#888888]">
                  Play any song or movie to record playback history.
                </div>
              ) : (
                <div className="bg-[#191919] border border-[#303030] rounded-xl divide-y divide-[#262626]">
                  {history.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => playMedia(h.media, history.map((x) => x.media))}
                      className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-[#222222] text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ArtworkCover src={h.media.artworkPath} alt={h.media.title} type={h.media.type} className="w-10 h-10" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{h.media.title}</div>
                          <div className="text-xs text-[#AAAAAA] truncate">
                            {h.media.artist} · {h.media.format}
                          </div>
                        </div>
                      </div>
                      <div className="text-xs font-mono-tabular text-[#888888] shrink-0">
                        {formatDuration(h.media.duration)} · {new Date(h.playedAt + 'Z').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : activeSection === 'equalizer' ? (
            <EqualizerView
              settings={audioSettings}
              onChange={(next) => void handleSaveAudioSettings(next)}
              audioOutputs={audioOutputs}
              isPlaying={isPlaying}
            />
          ) : activeSection === 'settings' ? (
            <SettingsView
              settings={appSettings}
              audioSettings={audioSettings}
              folders={folders}
              allMedia={allMedia}
              capabilities={capabilities}
              duplicatesCount={duplicatesCount}
              onUpdateSettings={(next) => void handleSaveAppSettings(next)}
              onUpdateAudioSettings={(next) => void handleSaveAudioSettings(next)}
              onRemoveFolder={async (id) => {
                await fetch(`/api/library/folders/${id}`, { method: 'DELETE' });
                await refreshAllData();
              }}
              onRescanLibrary={() => void handleRefreshLibrary()}
              onOpenAddFolder={(t) => setAddFolderModal(t)}
              onRestoreBackup={async (file) => {
                const payload = JSON.parse(await file.text());
                const res = await fetch('/api/restore', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(payload),
                });
                if (res.ok) {
                  const data = await res.json();
                  setAudioSettings(data.audioSettings);
                  setAppSettings(data.appSettings);
                }
              }}
              onResetDefaults={() => {
                void handleSaveAudioSettings(INITIAL_AUDIO_SETTINGS);
                void handleSaveAppSettings(INITIAL_APP_SETTINGS);
              }}
            />
          ) : null}
        </main>
      </div>

      {/* Persistent Bottom Media Player */}
      {showBottomPlayer &&
        (skin === 'classic' ? (
          <ClassicBottomDock
            media={currentMedia}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            isMuted={isMuted}
            shuffle={shuffle}
            repeatMode={repeatMode}
            playbackSpeed={playbackSpeed}
            subtitlesEnabled={selectedSubtitleTrack !== null}
            barsMode={appSettings.appearance.showWaveform}
            eqActive={activeSection === 'equalizer'}
            queueActive={activeSection === 'queue' || (classicSidebarOpen && activeSection !== 'home')}
            onTogglePlay={handleTogglePlay}
            onStop={handleStopPlayback}
            onPrev={handlePrevTrack}
            onNext={handleNextTrack}
            onSeek={handleSeek}
            onVolumeChange={(v) => {
              setVolume(v);
              setIsMuted(false);
            }}
            onToggleMute={() =>
              setIsMuted((m) => {
                const next = !m;
                if (!next && volume === 0) setVolume(0.8);
                return next;
              })
            }
            onToggleShuffle={() => setShuffle((s) => !s)}
            onCycleRepeat={() =>
              setRepeatMode((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
            }
            onToggleFullscreen={() => {
              if (!currentMedia) {
                setAddFolderModal('video');
                return;
              }
              setActiveSection('video-player');
            }}
            onToggleEq={() => {
              setClassicSidebarOpen(true);
              setActiveSection((s) => (s === 'equalizer' ? 'home' : 'equalizer'));
            }}
            onToggleQueue={() => {
              if (allMedia.length === 0) {
                setClassicSidebarOpen((o) => !o);
                return;
              }
              if (activeSection === 'queue' || activeSection === 'music') {
                setActiveSection('home');
              } else {
                setClassicSidebarOpen(true);
                setActiveSection(queue.length > 0 ? 'queue' : 'music');
              }
            }}
            onToggleBarsMode={() =>
              void handleSaveAppSettings({
                ...appSettings,
                appearance: {
                  ...appSettings.appearance,
                  showWaveform: !appSettings.appearance.showWaveform,
                },
              })
            }
            onSpeedChange={(spd) => setPlaybackSpeed(spd)}
            onToggleSubtitles={() => {
              if (!currentMedia) return;
              if (selectedSubtitleTrack !== null) setSelectedSubtitleTrack(null);
              else if (currentMedia.subtitleTracks.length > 0) setSelectedSubtitleTrack(0);
              else if (currentMedia.type === 'video') setActiveSection('video-player');
            }}
          />
        ) : (
          <BottomPlayer
            media={currentMedia}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            isMuted={isMuted}
            shuffle={shuffle}
            repeatMode={repeatMode}
            playbackSpeed={playbackSpeed}
            showWaveform={appSettings.appearance.showWaveform}
            queueOpen={activeSection === 'queue'}
            eqOpen={activeSection === 'equalizer'}
            subtitlesEnabled={selectedSubtitleTrack !== null}
            onTogglePlay={handleTogglePlay}
            onPrev={handlePrevTrack}
            onNext={handleNextTrack}
            onSeek={handleSeek}
            onVolumeChange={(v) => {
              setVolume(v);
              setIsMuted(false);
            }}
            onToggleMute={() =>
              setIsMuted((m) => {
                const next = !m;
                if (!next && volume === 0) setVolume(0.8);
                return next;
              })
            }
            onToggleShuffle={() => setShuffle((s) => !s)}
            onCycleRepeat={() =>
              setRepeatMode((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
            }
            onToggleFavorite={(id) => void handleToggleFavorite(id)}
            onToggleQueue={() => setActiveSection((s) => (s === 'queue' ? 'home' : 'queue'))}
            onToggleEq={() => setActiveSection((s) => (s === 'equalizer' ? 'home' : 'equalizer'))}
            onSpeedChange={(spd) => setPlaybackSpeed(spd)}
            onOpenVideoPlayer={() =>
              setActiveSection(currentMedia?.type === 'video' ? 'video-player' : 'now-playing')
            }
            onOpenVisualizerStage={() => {
              if (currentMedia) setActiveSection('video-player');
              else setActiveSection('equalizer');
            }}
            onToggleBarsMode={() =>
              void handleSaveAppSettings({
                ...appSettings,
                appearance: {
                  ...appSettings.appearance,
                  showWaveform: !appSettings.appearance.showWaveform,
                },
              })
            }
            onToggleSubtitlesQuick={() => {
              if (!currentMedia) return;
              if (selectedSubtitleTrack !== null) setSelectedSubtitleTrack(null);
              else if (currentMedia.subtitleTracks.length > 0) setSelectedSubtitleTrack(0);
            }}
            onTriggerPip={() => {
              const el = videoRef.current;
              if (el && document.pictureInPictureEnabled) {
                if (document.pictureInPictureElement) void document.exitPictureInPicture();
                else void el.requestPictureInPicture().catch(() => {});
              }
            }}
          />
        ))}

      {/* Launch Logo Splash (appears immediately when opened) */}
      {showLaunchSplash && (
        <div
          onClick={() => setShowLaunchSplash(false)}
          className="fixed inset-0 z-[60] bg-[#000000] flex flex-col items-center justify-center gap-4 select-none cursor-pointer"
        >
          <img
            src={carbonLogoBlue}
            alt="CARBON PLAYER"
            className="w-40 h-40 rounded-full object-cover bg-black shadow-[0_0_56px_rgba(22,119,255,0.62)] ring-2 ring-[#38BDF8]/50"
          />
          <div className="text-center space-y-1">
            <div className="text-base font-bold tracking-[0.22em] text-white">CARBON PLAYER</div>
            <div className="text-[11px] text-[#64748B]">Your Music. Your Movies. Your World.</div>
          </div>
        </div>
      )}

      {/* Global Drag & Drop Media / Subtitle Overlay */}
      {isDragOver && (
        <div className="fixed inset-0 z-50 bg-black/85 border-2 border-dashed border-[#1677FF] flex flex-col items-center justify-center gap-3 pointer-events-none">
          <div className="w-14 h-14 rounded-2xl bg-[#101218] border border-[#252936] flex items-center justify-center text-[#1677FF] shadow-[0_0_24px_rgba(22,119,255,0.4)]">
            <Upload className="w-7 h-7" />
          </div>
          <div className="text-base font-bold text-white">Drop Media or Subtitles to Play Immediately</div>
          <div className="text-xs text-[#94A3B8]">
            Audio & video files import to your library; .SRT / .ASS / .VTT attach to the active video
          </div>
        </div>
      )}

      {/* Modals */}
      {addFolderModal && (
        <AddMediaModal
          initialType={addFolderModal}
          onClose={() => setAddFolderModal(null)}
          onScanFolder={handleScanFolder}
          onUploadFiles={handleUploadFiles}
        />
      )}
      {networkStreamModal && (
        <NetworkStreamModal
          onClose={() => setNetworkStreamModal(false)}
          onOpenStream={handleOpenNetworkStream}
        />
      )}
      {jumpToTimeModal && (
        <JumpToTimeModal
          currentTime={currentTime}
          duration={duration}
          onClose={() => setJumpToTimeModal(false)}
          onJump={handleSeek}
        />
      )}
      {editMetaItem && (
        <EditMetadataModal
          item={editMetaItem}
          onClose={() => setEditMetaItem(null)}
          onSave={handleUpdateMetadata}
        />
      )}
      {fileInfoItem && (
        <FileInfoModal item={fileInfoItem} onClose={() => setFileInfoItem(null)} />
      )}
      {addToPlaylistItem && (
        <AddToPlaylistModal
          item={addToPlaylistItem}
          playlists={playlists}
          onClose={() => setAddToPlaylistItem(null)}
          onAdd={async (pid, mediaId) => {
            await fetch(`/api/playlists/${pid}/items`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ mediaId }),
            });
            await refreshAllData();
          }}
          onCreateAndAdd={async (name, mediaId) => {
            const res = await fetch('/api/playlists', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name }),
            });
            if (res.ok) {
              const data = await res.json();
              await fetch(`/api/playlists/${data.playlist.id}/items`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mediaId }),
              });
              await refreshAllData();
            }
          }}
        />
      )}
    </div>
  );
}
