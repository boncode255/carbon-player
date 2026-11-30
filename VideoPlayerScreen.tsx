import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Captions,
  ChevronLeft,
  FlipHorizontal2,
  Maximize,
  Minimize,
  Monitor,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Sliders,
  StepBack,
  StepForward,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { webAudioEngine } from '../audio/webAudioEngine';
import carbonLogoBlue from '../assets/images/carbon_logo_blue_1796032245525.jpg';
import type { AppSettings, MediaItem, PlayerSkin, RepeatMode } from '../types/media';
import { formatDuration } from '../utils/formatters';
import { AudioReactiveVisualizer, type VisualizerMode } from './AudioReactiveVisualizer';
import { ClassicBottomDock } from './ClassicBottomDock';

interface ParsedCue {
  start: number;
  end: number;
  text: string;
}

function parseVttCues(vtt: string): ParsedCue[] {
  const cues: ParsedCue[] = [];
  const blocks = vtt.replace(/\r\n/g, '\n').split(/\n\n+/);
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;
    const [startStr, endStr] = lines[timeLineIdx].split('-->').map((s) => s.trim().split(' ')[0]);
    const start = parseVttTimestamp(startStr);
    const end = parseVttTimestamp(endStr);
    const text = lines.slice(timeLineIdx + 1).join('\n').replace(/<[^>]+>/g, '');
    if (Number.isFinite(start) && Number.isFinite(end) && text) {
      cues.push({ start, end, text });
    }
  }
  return cues;
}

function parseVttTimestamp(ts: string): number {
  const parts = ts.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return NaN;
}

interface VideoEffects {
  brightness: number;
  contrast: number;
  saturate: number;
  hue: number;
  rotation: 0 | 90 | 180 | 270;
  flipH: boolean;
}

const DEFAULT_EFFECTS: VideoEffects = {
  brightness: 1,
  contrast: 1,
  saturate: 1,
  hue: 0,
  rotation: 0,
  flipH: false,
};

interface VideoPlayerScreenProps {
  skin?: PlayerSkin;
  video: MediaItem;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  streamUrl: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle?: boolean;
  repeatMode?: RepeatMode;
  playbackSpeed: number;
  selectedAudioTrack: number;
  selectedSubtitleTrack: number | null;
  subtitleDelay: number;
  borderlessMode: boolean;
  settings: AppSettings;
  snapshotSignal?: number;
  onTogglePlay: () => void;
  onStop?: () => void;
  onSeek: (time: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle?: () => void;
  onCycleRepeat?: () => void;
  onSpeedChange: (speed: number) => void;
  onAudioTrackChange: (trackIdx: number) => void;
  onSubtitleTrackChange: (trackIdx: number | null) => void;
  onSubtitleDelayChange: (delay: number) => void;
  onSubtitleStyleChange: (patch: Partial<AppSettings['subtitles']>) => void;
  onUploadSubtitle: (mediaId: number, file: File) => Promise<void>;
  onToggleBorderless: () => void;
  onBackToLibrary: () => void;
  onOpenEqualizer?: () => void;
  onOpenQueue?: () => void;
}

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const ASPECT_RATIOS: Array<AppSettings['video']['defaultAspectRatio']> = ['auto', '16:9', '4:3', '21:9', 'fill'];
const ZOOM_LEVELS = [1, 1.15, 1.3];

export function VideoPlayerScreen({
  skin = 'classic',
  video,
  videoRef,
  streamUrl,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  shuffle = false,
  repeatMode = 'off',
  playbackSpeed,
  selectedAudioTrack,
  selectedSubtitleTrack,
  subtitleDelay,
  borderlessMode,
  settings,
  snapshotSignal = 0,
  onTogglePlay,
  onStop,
  onSeek,
  onPrev,
  onNext,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onSpeedChange,
  onAudioTrackChange,
  onSubtitleTrackChange,
  onSubtitleDelayChange,
  onSubtitleStyleChange,
  onUploadSubtitle,
  onToggleBorderless,
  onBackToLibrary,
  onOpenEqualizer,
  onOpenQueue,
}: VideoPlayerScreenProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const subFileRef = useRef<HTMLInputElement | null>(null);

  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<AppSettings['video']['defaultAspectRatio']>(settings.video.defaultAspectRatio);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [effects, setEffects] = useState<VideoEffects>(DEFAULT_EFFECTS);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [showSubMenu, setShowSubMenu] = useState(false);
  const [showAudioMenu, setShowAudioMenu] = useState(false);
  const [showDisplayMenu, setShowDisplayMenu] = useState(false);
  const [cues, setCues] = useState<ParsedCue[]>([]);
  const [osdMsg, setOsdMsg] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [audioPulse, setAudioPulse] = useState(0);
  const [visualizerMode, setVisualizerMode] = useState<VisualizerMode>('radial');

  const hideTimerRef = useRef<number | null>(null);
  const osdTimerRef = useRef<number | null>(null);

  const isAudioStage = video.type === 'audio';

  const showOsd = useCallback((msg: string) => {
    setOsdMsg(msg);
    if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
    osdTimerRef.current = window.setTimeout(() => setOsdMsg(null), 1800);
  }, []);

  // Audio-reactive bass pulse for Audio Cinema Visualizer Stage
  useEffect(() => {
    if (!isAudioStage || !isPlaying) {
      setAudioPulse(0);
      return;
    }
    let raf = 0;
    const tick = () => {
      const { bass, overall } = webAudioEngine.getBandEnergies();
      setAudioPulse(bass * 0.7 + overall * 0.3);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isAudioStage, isPlaying]);

  // Auto-hide controls on inactivity
  const bumpControls = () => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (isPlaying && !isAudioStage) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
        setShowSubMenu(false);
        setShowAudioMenu(false);
        setShowDisplayMenu(false);
      }, settings.video.autoHideControlsMs || 3000);
    }
  };

  useEffect(() => {
    bumpControls();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [isPlaying, video.id, isAudioStage]);

  // Reset A-B loop when changing media
  useEffect(() => {
    setLoopA(null);
    setLoopB(null);
  }, [video.id]);

  // Enforce A-B Loop
  useEffect(() => {
    if (loopA !== null && loopB !== null && currentTime >= loopB) {
      onSeek(loopA);
    }
  }, [currentTime, loopA, loopB, onSeek]);

  // Listen for fullscreen changes
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Load selected subtitle VTT cues (skip for remote streams or audio)
  useEffect(() => {
    setVideoError(null);
    if (isAudioStage || selectedSubtitleTrack === null || video.id < 0) {
      setCues([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/media/${video.id}/subtitle/${selectedSubtitleTrack}`)
      .then((res) => (res.ok ? res.text() : ''))
      .then((vtt) => {
        if (!cancelled) setCues(vtt ? parseVttCues(vtt) : []);
      })
      .catch(() => {
        if (!cancelled) setCues([]);
      });
    return () => {
      cancelled = true;
    };
  }, [video.id, selectedSubtitleTrack, video.subtitleTracks.length, isAudioStage]);

  const activeCueText = useMemo(() => {
    if (selectedSubtitleTrack === null || cues.length === 0) return '';
    const adjustedTime = currentTime - subtitleDelay;
    const match = cues.find((c) => adjustedTime >= c.start && adjustedTime <= c.end);
    return match ? match.text : '';
  }, [cues, currentTime, subtitleDelay, selectedSubtitleTrack]);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  const handlePip = async () => {
    const el = videoRef.current;
    if (!el || isAudioStage || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await el.requestPictureInPicture();
      }
    } catch {
      showOsd('Picture-in-Picture unavailable');
    }
  };

  const handleScreenshot = useCallback(() => {
    const el = videoRef.current;
    if (!el || isAudioStage || el.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    const isQuarterTurn = effects.rotation === 90 || effects.rotation === 270;
    canvas.width = isQuarterTurn ? el.videoHeight : el.videoWidth;
    canvas.height = isQuarterTurn ? el.videoWidth : el.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    try {
      ctx.filter = `brightness(${effects.brightness}) contrast(${effects.contrast}) saturate(${effects.saturate}) hue-rotate(${effects.hue}deg)`;
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((effects.rotation * Math.PI) / 180);
      if (effects.flipH) ctx.scale(-1, 1);
      ctx.drawImage(el, -el.videoWidth / 2, -el.videoHeight / 2, el.videoWidth, el.videoHeight);
      ctx.restore();

      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${video.title.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Math.floor(currentTime)}s.png`;
      a.click();
      showOsd('Snapshot captured');
    } catch {
      showOsd('Snapshot blocked by remote CORS policy');
    }
  }, [videoRef, isAudioStage, video.title, currentTime, effects, showOsd]);

  useEffect(() => {
    if (snapshotSignal > 0) {
      handleScreenshot();
    }
  }, [snapshotSignal]);

  const handleCycleAbLoop = () => {
    if (loopA === null) {
      setLoopA(currentTime);
      setLoopB(null);
      showOsd(`Loop Point A: ${formatDuration(currentTime)}`);
    } else if (loopB === null) {
      if (currentTime <= loopA + 0.25) {
        showOsd('Move playhead past A to set B');
        return;
      }
      setLoopB(currentTime);
      showOsd(`A-B Loop: ${formatDuration(loopA)} → ${formatDuration(currentTime)}`);
    } else {
      setLoopA(null);
      setLoopB(null);
      showOsd('A-B Loop Cleared');
    }
  };

  // Mouse wheel volume up to 150% over viewport
  const handleWheelVolume = (e: React.WheelEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.closest('[data-video-popover="true"]')) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.05 : -0.05;
    const base = isMuted ? 0 : volume;
    const next = Math.max(0, Math.min(1.5, Number((base + step).toFixed(2))));
    onVolumeChange(next);
    showOsd(`Volume: ${Math.round(next * 100)}%`);
  };

  // VLC-style hotkeys while Cinema Screen is mounted & active
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!containerRef.current || containerRef.current.offsetParent === null) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
      ) {
        return;
      }

      const lower = e.key.toLowerCase();
      if (e.shiftKey && lower === 's' && !isAudioStage) {
        e.preventDefault();
        handleScreenshot();
      } else if (e.key === '[') {
        const next = Math.max(0.25, Number((playbackSpeed - 0.1).toFixed(2)));
        onSpeedChange(next);
        showOsd(`Speed: ${next}x`);
      } else if (e.key === ']') {
        const next = Math.min(2, Number((playbackSpeed + 0.1).toFixed(2)));
        onSpeedChange(next);
        showOsd(`Speed: ${next}x`);
      } else if (e.key === '=') {
        onSpeedChange(1);
        showOsd('Speed: 1.0x');
      } else if (lower === 'a' && !e.ctrlKey && !e.metaKey && !isAudioStage) {
        const nextIdx = (ASPECT_RATIOS.indexOf(aspectRatio) + 1) % ASPECT_RATIOS.length;
        const nextAr = ASPECT_RATIOS[nextIdx];
        setAspectRatio(nextAr);
        showOsd(`Aspect Ratio: ${nextAr}`);
      } else if (lower === 'c' && !e.ctrlKey && !e.metaKey && !isAudioStage) {
        const nextIdx = (ZOOM_LEVELS.indexOf(zoomScale) + 1) % ZOOM_LEVELS.length;
        const nextZoom = ZOOM_LEVELS[nextIdx];
        setZoomScale(nextZoom);
        showOsd(`Crop / Zoom: ${Math.round(nextZoom * 100)}%`);
      } else if (lower === 'g' && !isAudioStage) {
        const next = Number((subtitleDelay - 0.1).toFixed(1));
        onSubtitleDelayChange(next);
        showOsd(`Subtitle Delay: ${next.toFixed(1)}s`);
      } else if (lower === 'h' && !isAudioStage) {
        const next = Number((subtitleDelay + 0.1).toFixed(1));
        onSubtitleDelayChange(next);
        showOsd(`Subtitle Delay: ${next > 0 ? `+${next.toFixed(1)}` : next.toFixed(1)}s`);
      } else if (lower === 't' && !e.ctrlKey && !e.metaKey) {
        showOsd(`${formatDuration(currentTime)} / ${formatDuration(duration)}`);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isAudioStage,
    aspectRatio,
    zoomScale,
    playbackSpeed,
    subtitleDelay,
    currentTime,
    duration,
    handleScreenshot,
    onSpeedChange,
    onSubtitleDelayChange,
    showOsd,
  ]);

  const videoFrameClass = useMemo(() => {
    if (aspectRatio === 'fill') return 'w-full h-full object-cover';
    if (aspectRatio === '16:9') return 'aspect-video max-h-full max-w-full object-fill';
    if (aspectRatio === '4:3') return 'aspect-[4/3] max-h-full max-w-full object-fill';
    if (aspectRatio === '21:9') return 'aspect-[21/9] max-h-full max-w-full object-fill';
    return 'max-w-full max-h-full w-full h-full object-contain';
  }, [aspectRatio]);

  const isExternalStream = streamUrl.startsWith('http://') || streamUrl.startsWith('https://');
  const videoFilterStyle = `brightness(${effects.brightness}) contrast(${effects.contrast}) saturate(${effects.saturate}) hue-rotate(${effects.hue}deg)`;
  const videoTransformStyle = `scale(${zoomScale}) rotate(${effects.rotation}deg) scaleX(${effects.flipH ? -1 : 1})`;
  const useClassicDock = skin === 'classic' && !isFullscreen && !borderlessMode;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-[#000000] flex flex-col overflow-hidden select-none"
    >
      {video.id >= 0 && (
        <input
          ref={subFileRef}
          type="file"
          accept=".srt,.ass,.ssa,.sub,.vtt"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onUploadSubtitle(video.id, file);
            e.target.value = '';
          }}
        />
      )}
      <div
        onMouseMove={bumpControls}
        onWheel={handleWheelVolume}
        className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden"
      >
      {/* Video Element OR Audio Visualizer Centerpiece (matching reference dark cinema aesthetic) */}
      {!isAudioStage ? (
        <video
          ref={videoRef}
          src={streamUrl}
          muted={isMuted}
          playsInline
          crossOrigin={isExternalStream ? undefined : 'anonymous'}
          onClick={() => {
            webAudioEngine.unlock();
            onTogglePlay();
          }}
          onPlay={() => webAudioEngine.unlock()}
          onDoubleClick={toggleFullscreen}
          onError={() => setVideoError('Unable to decode this media stream directly. Verify file availability, URL, or codec support.')}
          style={{ transform: videoTransformStyle, filter: videoFilterStyle }}
          className={`${videoFrameClass} transition-transform duration-200 cursor-pointer`}
        />
      ) : (
        <div
          onClick={() => {
            webAudioEngine.unlock();
            onTogglePlay();
          }}
          className="relative w-full h-full flex flex-col items-center justify-center px-6 text-center cursor-pointer overflow-hidden"
        >
          {/* Fullscreen 60fps Audio-Reactive Visualizer Canvas */}
          <div className="absolute inset-0">
            <AudioReactiveVisualizer
              isPlaying={isPlaying}
              mode={visualizerMode}
              variant="stage"
              centerRadius={visualizerMode === 'radial' ? 78 : 54}
            />
          </div>

          {/* Centerpiece Logo & Track Info */}
          <div
            className={`relative z-10 flex flex-col items-center gap-4 transition-transform duration-300 ${
              visualizerMode === 'bars' ? '-translate-y-24' : ''
            }`}
          >
            <div
              className="w-36 h-36 rounded-full overflow-hidden flex items-center justify-center transition-transform duration-75 bg-black ring-2 ring-[#38BDF8]/50"
              style={{
                transform: `scale(${1 + audioPulse * 0.14})`,
                boxShadow: `0 0 ${42 + Math.round(audioPulse * 85)}px rgba(22, 119, 255, ${0.48 + audioPulse * 0.45})`,
              }}
            >
              <img
                src={carbonLogoBlue}
                alt="CARBON PLAYER"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-1 max-w-xl bg-black/55 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10">
              <h2 className="text-base sm:text-lg font-semibold text-white tracking-tight">
                {video.title} — {video.artist}
              </h2>
              <div className="text-xs font-mono-tabular text-[#94A3B8]">
                {video.album} · {video.format} · {Math.round((video.bitrate || 0) / 1000) || 320} kbps
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtitle Overlay */}
      {!isAudioStage && activeCueText && (
        <div
          className="absolute left-1/2 -translate-x-1/2 bottom-24 max-w-[80%] text-center pointer-events-none px-4 py-1.5 rounded-md whitespace-pre-line leading-snug"
          style={{
            fontSize: `${settings.subtitles.fontSize}px`,
            color: settings.subtitles.color,
            backgroundColor: `rgba(0, 0, 0, ${settings.subtitles.backgroundOpacity})`,
          }}
        >
          {activeCueText}
        </div>
      )}

      {/* Error State */}
      {videoError && (
        <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center p-6 text-center z-20">
          <p className="text-sm text-red-400 font-medium mb-3">{videoError}</p>
          <button
            type="button"
            onClick={onBackToLibrary}
            className="px-4 py-2 rounded-lg bg-[#161922] border border-[#252936] text-xs text-white hover:bg-[#1E222E]"
          >
            Back to Library
          </button>
        </div>
      )}

      {/* VLC Top-Right OSD Readout */}
      {osdMsg && (
        <div className="absolute top-16 right-5 px-4 py-2 rounded-lg bg-black/85 border border-[#252936] text-xs font-mono-tabular font-semibold text-[#38BDF8] shadow-xl pointer-events-none z-30">
          {osdMsg}
        </div>
      )}

      {/* Top Overlay Header (Clean '< Title' Cinema style matching reference) */}
      <div
        className={`absolute top-0 left-0 right-0 px-4 py-3 bg-gradient-to-b from-black/90 via-black/45 to-transparent flex items-center justify-between gap-4 transition-opacity duration-200 z-20 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToLibrary}
            aria-label="Back to library"
            className="inline-flex items-center justify-center p-1.5 rounded-lg text-[#D1D5DB] hover:text-white hover:bg-white/10 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {video.title}
              {video.artist ? ` — ${video.artist}` : ''}
            </div>
            <div className="text-[11px] font-mono-tabular text-[#64748B] truncate">
              {video.width && video.height ? `${video.width}×${video.height} · ` : ''}
              {video.format} · {video.videoCodec || video.audioCodec}
              {loopA !== null && (
                <span className="ml-2 text-[#38BDF8]">
                  [Loop {formatDuration(loopA)} → {loopB !== null ? formatDuration(loopB) : '...'}]
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAudioStage && (
            <div className="flex items-center gap-1 p-1 rounded-lg bg-black/70 border border-white/10">
              {(['radial', 'bars'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setVisualizerMode(m);
                    showOsd(`Visualizer: ${m.toUpperCase()}`);
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                    visualizerMode === m
                      ? 'bg-[#1677FF] text-white shadow-[0_0_12px_rgba(22,119,255,0.45)]'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={onToggleBorderless}
            title={borderlessMode ? 'Exit Borderless Theater' : 'Borderless Theater Mode'}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              borderlessMode
                ? 'bg-[#1677FF] border-[#1677FF] text-white shadow-[0_0_14px_rgba(22,119,255,0.45)]'
                : 'bg-black/60 border-white/10 text-white hover:bg-black/80'
            }`}
          >
            <Monitor className="w-3.5 h-3.5 inline mr-1.5" />
            {borderlessMode ? 'Theater On' : 'Theater'}
          </button>
          {!isAudioStage && (
            <button
              type="button"
              onClick={handleScreenshot}
              title="Capture Frame Snapshot (Shift+S)"
              className="p-2 rounded-lg bg-black/60 hover:bg-black/80 border border-white/10 text-white"
            >
              <Camera className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom Cinema Control Overlay (hidden when Classic Desktop bottom dock is mounted) */}
      {!useClassicDock && (
      <div
        className={`absolute bottom-0 left-0 right-0 px-5 pb-4 pt-12 bg-gradient-to-t from-black via-black/70 to-transparent transition-opacity duration-200 z-20 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Seek Bar */}
        <div className="flex items-center gap-3 mb-3">
          <span className="text-xs font-mono-tabular text-[#CBD5E1] w-11 text-right">{formatDuration(currentTime)}</span>
          <input
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Seek media"
            className="flex-1 carbon-slider h-1 rounded-full"
            style={{
              background: `linear-gradient(to right, #1677FF ${duration > 0 ? (currentTime / duration) * 100 : 0}%, rgba(255,255,255,0.2) 0%)`,
            }}
          />
          <span className="text-xs font-mono-tabular text-[#64748B] w-11">{formatDuration(duration)}</span>
        </div>

        {/* Main Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onPrev}
              title="Previous (P)"
              className="p-2 rounded-lg text-white hover:bg-white/10"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => {
                webAudioEngine.unlock();
                onTogglePlay();
              }}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-11 h-11 rounded-full bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_24px_rgba(22,119,255,0.55)] flex items-center justify-center mx-1 transition-all"
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={onNext}
              title="Next (N)"
              className="p-2 rounded-lg text-white hover:bg-white/10"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => onSeek(Math.max(0, currentTime - 10))}
              title="Seek -10s"
              className="p-2 rounded-lg text-[#E2E8F0] hover:bg-white/10"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSeek(Math.min(duration, currentTime + 10))}
              title="Seek +10s"
              className="p-2 rounded-lg text-[#E2E8F0] hover:bg-white/10"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            {!isAudioStage && (
              <>
                <button
                  type="button"
                  onClick={() => onSeek(Math.max(0, currentTime - 1 / 25))}
                  title="Frame Step Back"
                  className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 hidden sm:inline-flex"
                >
                  <StepBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onSeek(Math.min(duration, currentTime + 1 / 25))}
                  title="Frame Step Forward"
                  className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 hidden sm:inline-flex"
                >
                  <StepForward className="w-4 h-4" />
                </button>
              </>
            )}

            {/* A-B Loop */}
            <button
              type="button"
              onClick={handleCycleAbLoop}
              title={
                loopA === null
                  ? 'Set A-B Loop Start'
                  : loopB === null
                    ? 'Set A-B Loop End'
                    : 'Clear A-B Loop'
              }
              className={`px-2 py-1 rounded-lg border text-[11px] font-mono-tabular flex items-center gap-1 ml-1 whitespace-nowrap ${
                loopA !== null
                  ? 'bg-[#1677FF] border-[#1677FF] text-white font-semibold'
                  : 'bg-black/70 border-white/15 text-white hover:border-[#1677FF]'
              }`}
            >
              <Repeat className="w-3 h-3" />
              {loopA === null ? 'A-B' : loopB === null ? 'A→?' : 'A↔B'}
            </button>
          </div>

          <div className="flex items-center gap-2 relative">
            {/* Speed Selector */}
            <select
              value={playbackSpeed}
              onChange={(e) => {
                const next = Number(e.target.value);
                onSpeedChange(next);
                showOsd(`Speed: ${next}x`);
              }}
              aria-label="Playback speed"
              className="bg-black/70 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular text-white outline-none hover:border-[#1677FF]"
            >
              {SPEEDS.map((s) => (
                <option key={s} value={s}>
                  {s}x
                </option>
              ))}
            </select>

            {!isAudioStage && (
              <>
                {/* Audio Track Picker */}
                <div className="relative" data-video-popover="true">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAudioMenu((p) => !p);
                      setShowSubMenu(false);
                      setShowDisplayMenu(false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-black/70 border border-white/15 hover:border-[#1677FF] text-xs text-white whitespace-nowrap"
                  >
                    Audio ({video.audioTracks.length || 1})
                  </button>
                  {showAudioMenu && (
                    <div className="absolute bottom-10 right-0 w-60 bg-[#11131A] border border-[#252936] rounded-xl p-2 shadow-2xl space-y-1 z-30">
                      <div className="px-2 py-1 text-[11px] font-semibold text-[#64748B]">Audio Streams</div>
                      {(video.audioTracks.length > 0
                        ? video.audioTracks
                        : [{ index: 0, title: 'Default Audio', language: 'und', codec: video.audioCodec }]
                      ).map((t) => (
                        <button
                          key={t.index}
                          type="button"
                          onClick={() => {
                            onAudioTrackChange(t.index);
                            setShowAudioMenu(false);
                            showOsd(`Audio: ${t.title}`);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between ${
                            selectedAudioTrack === t.index ? 'bg-[#1A1D28] text-[#38BDF8]' : 'text-white hover:bg-[#1A1D28]'
                          }`}
                        >
                          <span className="truncate">{t.title}</span>
                          <span className="text-[10px] font-mono-tabular text-[#64748B] ml-2">
                            {t.language.toUpperCase()} · {t.codec}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Subtitles Picker */}
                <div className="relative" data-video-popover="true">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSubMenu((p) => !p);
                      setShowAudioMenu(false);
                      setShowDisplayMenu(false);
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs whitespace-nowrap ${
                      selectedSubtitleTrack !== null
                        ? 'bg-[#1677FF] border-[#1677FF] text-white font-semibold'
                        : 'bg-black/70 border-white/15 text-white hover:border-[#1677FF]'
                    }`}
                  >
                    <Captions className="w-3.5 h-3.5" />
                    Subtitles
                  </button>
                  {showSubMenu && (
                    <div className="absolute bottom-10 right-0 w-72 bg-[#11131A] border border-[#252936] rounded-xl p-3 shadow-2xl space-y-2.5 z-30">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">Subtitles</span>
                        {video.id >= 0 && (
                          <button
                            type="button"
                            onClick={() => subFileRef.current?.click()}
                            className="inline-flex items-center gap-1 text-[11px] text-[#38BDF8] hover:underline"
                          >
                            <Upload className="w-3 h-3" />
                            Load .SRT/.ASS/.VTT
                          </button>
                        )}
                      </div>

                      <div className="space-y-1 max-h-36 overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => onSubtitleTrackChange(null)}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs ${
                            selectedSubtitleTrack === null ? 'bg-[#1A1D28] text-[#38BDF8]' : 'text-[#94A3B8] hover:bg-[#1A1D28]'
                          }`}
                        >
                          Off
                        </button>
                        {video.subtitleTracks.map((sub, idx) => (
                          <button
                            key={`${sub.label}-${idx}`}
                            type="button"
                            onClick={() => onSubtitleTrackChange(idx)}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between ${
                              selectedSubtitleTrack === idx ? 'bg-[#1A1D28] text-[#38BDF8]' : 'text-white hover:bg-[#1A1D28]'
                            }`}
                          >
                            <span className="truncate">{sub.label}</span>
                            <span className="text-[10px] font-mono-tabular text-[#64748B] ml-2">
                              {sub.format.toUpperCase()}
                            </span>
                          </button>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-[#252936] space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#94A3B8]">Subtitle Delay (G / H)</span>
                          <span className="font-mono-tabular text-[#38BDF8]">{subtitleDelay.toFixed(1)}s</span>
                        </div>
                        <input
                          type="range"
                          min={-5}
                          max={5}
                          step={0.1}
                          value={subtitleDelay}
                          onChange={(e) => onSubtitleDelayChange(Number(e.target.value))}
                          className="w-full carbon-slider bg-[#252936] h-1 rounded-full"
                        />
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-[#94A3B8]">Size</span>
                          <div className="flex items-center gap-1">
                            {[16, 20, 26, 32].map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => onSubtitleStyleChange({ fontSize: sz })}
                                className={`px-1.5 py-0.5 rounded font-mono-tabular ${
                                  settings.subtitles.fontSize === sz ? 'bg-[#1677FF] text-white' : 'bg-[#1A1D28] text-white'
                                }`}
                              >
                                {sz}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-[#94A3B8]">Color</span>
                          <div className="flex items-center gap-1.5">
                            {['#FFFFFF', '#FDE047', '#38BDF8', '#1677FF'].map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => onSubtitleStyleChange({ color: c })}
                                className={`w-4 h-4 rounded-full border ${
                                  settings.subtitles.color === c ? 'border-white scale-110' : 'border-transparent'
                                }`}
                                style={{ backgroundColor: c }}
                                aria-label={`Subtitle color ${c}`}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Video Effects, Aspect Ratio & Geometry Popover */}
                <div className="relative" data-video-popover="true">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDisplayMenu((p) => !p);
                      setShowAudioMenu(false);
                      setShowSubMenu(false);
                    }}
                    title="Video Effects, Aspect Ratio & Transform"
                    className="p-1.5 rounded-lg bg-black/70 border border-white/15 hover:border-[#1677FF] text-white"
                  >
                    <Sliders className="w-4 h-4" />
                  </button>
                  {showDisplayMenu && (
                    <div className="absolute bottom-10 right-0 w-72 bg-[#11131A] border border-[#252936] rounded-xl p-3.5 shadow-2xl space-y-3 z-30">
                      <div>
                        <div className="text-[11px] font-semibold text-[#64748B] mb-1.5">Aspect Ratio (A)</div>
                        <div className="grid grid-cols-5 gap-1">
                          {ASPECT_RATIOS.map((ar) => (
                            <button
                              key={ar}
                              type="button"
                              onClick={() => {
                                setAspectRatio(ar);
                                showOsd(`Aspect: ${ar}`);
                              }}
                              className={`px-1.5 py-1 rounded text-[10px] font-mono-tabular ${
                                aspectRatio === ar ? 'bg-[#1677FF] text-white font-semibold' : 'bg-[#1A1D28] text-white'
                              }`}
                            >
                              {ar}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] font-semibold text-[#64748B] mb-1.5">Crop / Zoom (C)</div>
                        <div className="grid grid-cols-3 gap-1">
                          {ZOOM_LEVELS.map((z) => (
                            <button
                              key={z}
                              type="button"
                              onClick={() => {
                                setZoomScale(z);
                                showOsd(`Zoom: ${Math.round(z * 100)}%`);
                              }}
                              className={`px-2 py-1 rounded text-[11px] font-mono-tabular ${
                                zoomScale === z ? 'bg-[#1677FF] text-white font-semibold' : 'bg-[#1A1D28] text-white'
                              }`}
                            >
                              {Math.round(z * 100)}%
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#252936] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[#64748B]">Video Adjustments</span>
                          <button
                            type="button"
                            onClick={() => {
                              setEffects(DEFAULT_EFFECTS);
                              showOsd('Effects Reset');
                            }}
                            className="text-[10px] text-[#38BDF8] hover:underline"
                          >
                            Reset
                          </button>
                        </div>

                        <EffectSlider
                          label="Brightness"
                          value={effects.brightness}
                          min={0.5}
                          max={1.5}
                          step={0.05}
                          display={`${Math.round(effects.brightness * 100)}%`}
                          onChange={(v) => setEffects((e) => ({ ...e, brightness: v }))}
                        />
                        <EffectSlider
                          label="Contrast"
                          value={effects.contrast}
                          min={0.5}
                          max={1.5}
                          step={0.05}
                          display={`${Math.round(effects.contrast * 100)}%`}
                          onChange={(v) => setEffects((e) => ({ ...e, contrast: v }))}
                        />
                        <EffectSlider
                          label="Saturation"
                          value={effects.saturate}
                          min={0}
                          max={2}
                          step={0.05}
                          display={`${Math.round(effects.saturate * 100)}%`}
                          onChange={(v) => setEffects((e) => ({ ...e, saturate: v }))}
                        />
                        <EffectSlider
                          label="Hue"
                          value={effects.hue}
                          min={-180}
                          max={180}
                          step={5}
                          display={`${effects.hue}°`}
                          onChange={(v) => setEffects((e) => ({ ...e, hue: v }))}
                        />

                        <div className="flex items-center justify-between pt-1">
                          <div className="flex items-center gap-1">
                            {([0, 90, 180, 270] as const).map((deg) => (
                              <button
                                key={deg}
                                type="button"
                                onClick={() => setEffects((e) => ({ ...e, rotation: deg }))}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular ${
                                  effects.rotation === deg ? 'bg-[#1677FF] text-white font-semibold' : 'bg-[#1A1D28] text-white'
                                }`}
                              >
                                {deg}°
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => setEffects((e) => ({ ...e, flipH: !e.flipH }))}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] ${
                              effects.flipH ? 'bg-[#1677FF] text-white font-semibold' : 'bg-[#1A1D28] text-white'
                            }`}
                          >
                            <FlipHorizontal2 className="w-3 h-3" />
                            Flip
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handlePip}
                  title="Picture-in-Picture"
                  className="p-1.5 rounded-lg bg-black/70 border border-white/15 hover:border-[#1677FF] text-white"
                >
                  <PictureInPicture2 className="w-4 h-4" />
                </button>
              </>
            )}

            {/* Volume (0–150% Boost + Mouse Wheel) */}
            <div className="flex items-center gap-1.5 ml-1">
              <button type="button" onClick={onToggleMute} className="p-1.5 text-white hover:text-[#38BDF8]">
                {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Volume"
                className="w-20 carbon-slider h-1 rounded-full hidden sm:block"
                style={{
                  background: `linear-gradient(to right, ${
                    !isMuted && volume > 1 ? '#38BDF8' : '#1677FF'
                  } ${((isMuted ? 0 : volume) / 1.5) * 100}%, rgba(255,255,255,0.22) 0%)`,
                }}
              />
              <span
                className={`text-[10px] font-mono-tabular hidden md:inline ${
                  !isMuted && volume > 1.01 ? 'text-[#38BDF8] font-semibold' : 'text-[#94A3B8]'
                }`}
              >
                {Math.round((isMuted ? 0 : volume) * 100)}%
              </span>
            </div>

            <button
              type="button"
              onClick={toggleFullscreen}
              title="Fullscreen (F)"
              className="p-1.5 rounded-lg bg-black/70 border border-white/15 hover:border-[#1677FF] text-white"
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
      )}
      </div>

      {useClassicDock && (
        <ClassicBottomDock
          media={video}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          isMuted={isMuted}
          shuffle={shuffle}
          repeatMode={repeatMode}
          playbackSpeed={playbackSpeed}
          subtitlesEnabled={selectedSubtitleTrack !== null}
          visualizerMode={visualizerMode}
          showVisualizerSwitcher={isAudioStage}
          barsMode={settings.appearance.showWaveform}
          onTogglePlay={onTogglePlay}
          onStop={() => onStop?.()}
          onPrev={onPrev}
          onNext={onNext}
          onSeek={onSeek}
          onVolumeChange={onVolumeChange}
          onToggleMute={onToggleMute}
          onToggleShuffle={() => onToggleShuffle?.()}
          onCycleRepeat={() => onCycleRepeat?.()}
          onToggleFullscreen={toggleFullscreen}
          onToggleEq={() => onOpenEqualizer?.()}
          onToggleQueue={() => onOpenQueue?.()}
          onSpeedChange={(spd) => {
            onSpeedChange(spd);
            showOsd(`Speed: ${spd}x`);
          }}
          onToggleSubtitles={() => {
            if (isAudioStage) return;
            if (selectedSubtitleTrack !== null) {
              onSubtitleTrackChange(null);
              showOsd('Subtitles: Off');
            } else if (video.subtitleTracks.length > 0) {
              onSubtitleTrackChange(0);
              showOsd(`Subtitle: ${video.subtitleTracks[0].label}`);
            } else if (video.id >= 0) {
              subFileRef.current?.click();
            }
          }}
          onVisualizerModeChange={(m) => {
            setVisualizerMode(m);
            showOsd(`Visualizer: ${m.toUpperCase()}`);
          }}
        />
      )}
    </div>
  );
}

function EffectSlider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-[#94A3B8]">{label}</span>
        <span className="font-mono-tabular text-white">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full carbon-slider bg-[#252936] h-1 rounded-full"
      />
    </div>
  );
}
