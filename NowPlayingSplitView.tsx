import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  Heart,
  Infinity as InfinityIcon,
  Maximize2,
  Menu,
  MoreHorizontal,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { webAudioEngine } from '../audio/webAudioEngine';
import carbonLogoBlue from '../assets/images/carbon_logo_blue_1796032245525.jpg';
import type { MediaItem, RepeatMode } from '../types/media';
import { formatDuration } from '../utils/formatters';
import { ArtworkCover } from './ArtworkCover';
import { AudioReactiveVisualizer, type VisualizerMode } from './AudioReactiveVisualizer';

interface NowPlayingSplitViewProps {
  media: MediaItem | null;
  queue: MediaItem[];
  queueIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  audioOutputLabel: string;
  onBackToLibrary: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: (id: number) => void;
  onPlayQueueItem: (index: number) => void;
  onMoveQueueItem: (from: number, to: number) => void;
  onOpenFileInfo: (item: MediaItem) => void;
  onOpenEqualizer: () => void;
  onOpenCinemaVisualizer?: () => void;
}

export function NowPlayingSplitView({
  media,
  queue,
  queueIndex,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  shuffle,
  repeatMode,
  audioOutputLabel,
  onBackToLibrary,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavorite,
  onPlayQueueItem,
  onMoveQueueItem,
  onOpenFileInfo,
  onOpenEqualizer,
  onOpenCinemaVisualizer,
}: NowPlayingSplitViewProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [stageMode, setStageMode] = useState<'cover' | VisualizerMode>('cover');
  const [bassEnergy, setBassEnergy] = useState(0);

  useEffect(() => {
    if (!isPlaying) {
      setBassEnergy(0);
      return;
    }
    let raf = 0;
    const tick = () => {
      const { bass, overall } = webAudioEngine.getBandEnergies();
      setBassEnergy(bass * 0.72 + overall * 0.28);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, media?.id]);

  const remaining = Math.max(0, (duration || media?.duration || 0) - currentTime);
  const totalDur = Math.max(duration || media?.duration || 1, 1);
  const progressPct = Math.min(100, (currentTime / totalDur) * 100);
  const volPct = Math.round((isMuted ? 0 : volume) * 100);

  // Build "Continue Playing" list starting after current item, falling back to full queue
  const upcomingItems = useMemo(() => {
    if (queue.length === 0) return [];
    return queue.map((item, idx) => ({ item, idx }));
  }, [queue]);

  return (
    <div className="relative w-full h-full bg-[#090A0E] text-white overflow-hidden select-none flex flex-col">
      {/* Ambient Blurred Album Artwork Backdrop with Bass-Reactive Pulse */}
      {media?.artworkPath ? (
        <img
          src={media.artworkPath}
          alt=""
          aria-hidden="true"
          style={{
            transform: `scale(${1.22 + bassEnergy * 0.14})`,
            opacity: 0.36 + bassEnergy * 0.22,
          }}
          className="absolute inset-0 w-full h-full object-cover blur-[90px] saturate-150 pointer-events-none transition-transform duration-150"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none transition-transform duration-150"
          style={{
            transform: `scale(${1 + bassEnergy * 0.12})`,
            background: `radial-gradient(circle at 28% 42%, rgba(22, 119, 255, ${0.26 + bassEnergy * 0.26}), transparent 52%), radial-gradient(circle at 75% 60%, rgba(56, 189, 248, ${0.14 + bassEnergy * 0.18}), transparent 55%)`,
          }}
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/35 to-black/70 pointer-events-none"
      />

      {/* Subtle Top Bar */}
      <div className="relative z-10 px-6 pt-4 pb-2 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToLibrary}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 backdrop-blur-md text-xs font-medium text-white/90 transition-colors whitespace-nowrap shrink-0"
        >
          <ChevronLeft className="w-4 h-4" />
          Library
        </button>

        {/* Showcase Mode Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-white/10 backdrop-blur-md border border-white/10 overflow-x-auto">
          {(['cover', 'radial', 'bars'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setStageMode(mode)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                stageMode === mode
                  ? 'bg-[#1677FF] text-white shadow-[0_0_12px_rgba(22,119,255,0.45)]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              {mode === 'cover' ? 'Artwork' : mode}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenCinemaVisualizer && (
            <button
              type="button"
              onClick={onOpenCinemaVisualizer}
              title="Fullscreen Visualizer Stage"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 backdrop-blur-md text-xs font-medium text-white/90 transition-colors whitespace-nowrap shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Stage
            </button>
          )}
          <button
            type="button"
            onClick={onOpenEqualizer}
            title="Open 10-Band Equalizer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 backdrop-blur-md text-xs font-medium text-white/90 transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            EQ
          </button>
        </div>
      </div>

      {/* Main Two-Column Split Layout */}
      <div className="relative z-10 flex-1 min-h-0 px-6 md:px-12 lg:px-16 pb-6 pt-2 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center max-w-[1400px] w-full mx-auto">
        {/* LEFT COLUMN: Album Artwork / Live Visualizer + Track Meta + Spectrum + Scrub + Transport */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center w-full max-w-[380px] mx-auto space-y-4">
          {/* Square Album Artwork OR Live 60fps Visualizer Stage */}
          <div
            onClick={() => {
              if (!media) return;
              webAudioEngine.unlock();
              onTogglePlay();
            }}
            style={{
              transform: `scale(${1 + bassEnergy * 0.042})`,
              boxShadow: `0 24px 68px rgba(0,0,0,0.65), 0 0 ${18 + Math.round(bassEnergy * 52)}px rgba(22, 119, 255, ${
                isPlaying ? 0.25 + bassEnergy * 0.45 : 0.08
              })`,
            }}
            className="relative w-full aspect-square max-w-[340px] rounded-2xl overflow-hidden border border-white/15 bg-[#08090C] flex items-center justify-center cursor-pointer transition-transform duration-75"
          >
            {stageMode !== 'cover' ? (
              <div className="relative w-full h-full bg-black flex items-center justify-center">
                <AudioReactiveVisualizer
                  isPlaying={isPlaying}
                  mode={stageMode}
                  variant="stage"
                  centerRadius={54}
                />
                {stageMode === 'radial' && (
                  <div
                    className="relative z-10 w-24 h-24 rounded-full overflow-hidden bg-black ring-2 ring-[#38BDF8]/50 pointer-events-none"
                    style={{
                      transform: `scale(${1 + bassEnergy * 0.14})`,
                      boxShadow: `0 0 ${24 + Math.round(bassEnergy * 42)}px rgba(22, 119, 255, 0.55)`,
                    }}
                  >
                    <img
                      src={media?.artworkPath || carbonLogoBlue}
                      alt={media?.title || 'CARBON PLAYER'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
            ) : media?.artworkPath ? (
              <img
                src={media.artworkPath}
                alt={media.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-black flex items-center justify-center p-4">
                <img
                  src={carbonLogoBlue}
                  alt="CARBON PLAYER"
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            {isPlaying && stageMode === 'cover' && (
              <div className="absolute bottom-3 right-3 px-2 py-1 rounded-md bg-black/65 backdrop-blur-md border border-white/10 flex items-end gap-0.5 h-6">
                <span className="w-0.5 h-3.5 bg-[#38BDF8] rounded-full carbon-eq-bar" style={{ animationDelay: '0ms' }} />
                <span className="w-0.5 h-4 bg-[#1677FF] rounded-full carbon-eq-bar" style={{ animationDelay: '180ms' }} />
                <span className="w-0.5 h-2.5 bg-[#38BDF8] rounded-full carbon-eq-bar" style={{ animationDelay: '320ms' }} />
                <span className="w-0.5 h-3.5 bg-[#7CE8FF] rounded-full carbon-eq-bar" style={{ animationDelay: '90ms' }} />
              </div>
            )}
          </div>

          {/* Title, Artist, Live Spectrum Strip & Action Circles */}
          <div className="w-full max-w-[340px] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-white truncate">
                  {media ? media.title : 'Nothing Playing'}
                </h1>
                <p className="text-sm text-white/65 truncate">
                  {media ? media.artist : 'Select a track from your library'}
                </p>
              </div>
              {media && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setStageMode((m) => (m === 'cover' ? 'radial' : 'cover'))}
                    title="Toggle Live Visualizer"
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                      stageMode !== 'cover'
                        ? 'bg-[#1677FF] text-white'
                        : 'bg-white/12 hover:bg-white/20 text-white/85'
                    }`}
                  >
                    <Activity className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => media.id >= 0 && onToggleFavorite(media.id)}
                    aria-label="Toggle favorite"
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                      media.isFavorite
                        ? 'bg-[#1677FF] text-white'
                        : 'bg-white/12 hover:bg-white/20 text-white/85'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${media.isFavorite ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenFileInfo(media)}
                    aria-label="Media properties"
                    className="w-8 h-8 rounded-full bg-white/12 hover:bg-white/20 text-white/85 flex items-center justify-center transition-colors"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Real-time 60fps Frequency Spectrum & Oscilloscope Bar */}
            <div className="h-10 w-full rounded-lg bg-black/35 border border-white/10 px-2 py-1 overflow-hidden">
              <AudioReactiveVisualizer isPlaying={isPlaying} mode="bars" variant="compact" />
            </div>

            {/* Seek Scrubber with Elapsed & Remaining Time */}
            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={totalDur}
                step={0.1}
                disabled={!media}
                value={Math.min(currentTime, totalDur)}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="Seek track"
                className="w-full carbon-slider h-1.5 rounded-full"
                style={{
                  background: `linear-gradient(to right, rgba(255,255,255,0.88) ${progressPct}%, rgba(255,255,255,0.22) 0%)`,
                }}
              />
              <div className="flex items-center justify-between text-[11px] font-mono-tabular text-white/55">
                <span>{formatDuration(currentTime)}</span>
                <span>-{formatDuration(remaining)}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="flex items-center justify-between px-2 pt-1">
              <button
                type="button"
                onClick={onToggleShuffle}
                title="Shuffle"
                className={`p-2 rounded-full transition-colors ${
                  shuffle ? 'text-[#38BDF8]' : 'text-white/55 hover:text-white'
                }`}
              >
                <Shuffle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onPrev}
                disabled={!media}
                title="Previous"
                className="p-2 text-white hover:text-white/80 disabled:opacity-35 transition-transform active:scale-95"
              >
                <SkipBack className="w-7 h-7 fill-current" />
              </button>

              <button
                type="button"
                onClick={() => {
                  webAudioEngine.unlock();
                  onTogglePlay();
                }}
                disabled={!media}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-14 h-14 rounded-full bg-white hover:bg-white/90 text-[#090A0E] shadow-[0_8px_28px_rgba(255,255,255,0.25)] flex items-center justify-center transition-transform active:scale-95 disabled:opacity-35"
              >
                {isPlaying ? (
                  <Pause className="w-7 h-7 fill-current" />
                ) : (
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={onNext}
                disabled={!media}
                title="Next"
                className="p-2 text-white hover:text-white/80 disabled:opacity-35 transition-transform active:scale-95"
              >
                <SkipForward className="w-7 h-7 fill-current" />
              </button>

              <button
                type="button"
                onClick={onCycleRepeat}
                title={`Repeat: ${repeatMode}`}
                className={`p-2 rounded-full transition-colors ${
                  repeatMode !== 'off' ? 'text-[#38BDF8]' : 'text-white/55 hover:text-white'
                }`}
              >
                {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
              </button>
            </div>

            {/* Volume Slider (0–150% Software Boost) */}
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label="Toggle mute"
                className="text-white/60 hover:text-white"
              >
                {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume1 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Master volume"
                className="flex-1 carbon-slider h-1 rounded-full"
                style={{
                  background: `linear-gradient(to right, ${
                    !isMuted && volume > 1 ? '#38BDF8' : 'rgba(255,255,255,0.85)'
                  } ${((isMuted ? 0 : volume) / 1.5) * 100}%, rgba(255,255,255,0.2) 0%)`,
                }}
              />
              <Volume2 className="w-4 h-4 text-white/60" />
            </div>

            {/* Audio Device / Format Output Caption */}
            <div className="flex items-center justify-between text-[11px] text-white/55 pt-1">
              <span className="truncate">{audioOutputLabel}</span>
              <span className={`font-mono-tabular ${volPct > 100 ? 'text-[#38BDF8] font-semibold' : ''}`}>
                {volPct}%{media ? ` · ${media.format}` : ''}
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Continue Playing Queue / Synced Lyrics */}
        <div className="lg:col-span-7 flex flex-col h-full max-h-[640px] min-h-0">
          {/* Right Header */}
          <div className="flex items-center justify-between gap-4 pb-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white">Continue Playing</h2>
              <p className="text-xs text-white/55 truncate">
                {media ? `From ${media.album || 'Library'}` : 'Queue is empty'}
              </p>
            </div>

            {/* Autoplay / Shuffle & Repeat Pill Controls matching screenshot top-right */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleShuffle}
                title="Shuffle / Autoplay"
                className={`px-3.5 py-1.5 rounded-full transition-colors ${
                  shuffle
                    ? 'bg-white/85 text-[#090A0E]'
                    : 'bg-white/12 hover:bg-white/20 text-white/80'
                }`}
              >
                <InfinityIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onCycleRepeat}
                title={`Repeat (${repeatMode})`}
                className={`px-3.5 py-1.5 rounded-full transition-colors ${
                  repeatMode !== 'off'
                    ? 'bg-white/85 text-[#090A0E]'
                    : 'bg-white/12 hover:bg-white/20 text-white/80'
                }`}
              >
                {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Scrollable Continue Playing Queue */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 divide-y divide-white/10">
            {upcomingItems.length === 0 ? (
              <div className="py-16 text-center text-sm text-white/50">
                Play any song or video to populate your Continue Playing queue.
              </div>
            ) : (
              upcomingItems.map(({ item, idx }) => {
                const isCurrent = idx === queueIndex;
                return (
                  <div
                    key={`${item.id}-${idx}`}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null && dragIndex !== idx) {
                        onMoveQueueItem(dragIndex, idx);
                      }
                      setDragIndex(null);
                    }}
                    onClick={() => onPlayQueueItem(idx)}
                    className={`group py-2.5 px-2 flex items-center justify-between gap-3 cursor-pointer rounded-lg transition-colors ${
                      isCurrent ? 'bg-white/12' : 'hover:bg-white/8'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ArtworkCover
                        src={item.artworkPath}
                        alt={item.title}
                        type={item.type}
                        className="w-11 h-11"
                        rounded="rounded-md"
                      />
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium truncate ${
                            isCurrent ? 'text-[#38BDF8]' : 'text-white'
                          }`}
                        >
                          {item.title}
                        </div>
                        <div className="text-xs text-white/60 truncate">{item.artist}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {isCurrent && isPlaying && (
                        <div className="flex items-end gap-0.5 h-4 mr-1" aria-label="Playing">
                          <span className="w-0.5 h-3 bg-[#38BDF8] rounded-full carbon-eq-bar" style={{ animationDelay: '0ms' }} />
                          <span className="w-0.5 h-4 bg-[#1677FF] rounded-full carbon-eq-bar" style={{ animationDelay: '160ms' }} />
                          <span className="w-0.5 h-2.5 bg-[#38BDF8] rounded-full carbon-eq-bar" style={{ animationDelay: '300ms' }} />
                          <span className="w-0.5 h-3.5 bg-[#7CE8FF] rounded-full carbon-eq-bar" style={{ animationDelay: '110ms' }} />
                        </div>
                      )}
                      <span className="text-[11px] font-mono-tabular text-white/40 hidden sm:inline">
                        {formatDuration(item.duration)}
                      </span>
                      <Menu className="w-4 h-4 text-white/35 group-hover:text-white/75" />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
