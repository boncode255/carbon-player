import {
  BarChart3,
  Captions,
  Heart,
  ListVideo,
  Maximize2,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { MediaItem, RepeatMode } from '../types/media';
import { formatDuration } from '../utils/formatters';
import { ArtworkCover } from './ArtworkCover';
import { BottomDockBarsVisualizer } from './BottomDockBarsVisualizer';

interface BottomPlayerProps {
  media: MediaItem | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  playbackSpeed: number;
  showWaveform: boolean;
  queueOpen: boolean;
  eqOpen: boolean;
  subtitlesEnabled: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: (id: number) => void;
  onToggleQueue: () => void;
  onToggleEq: () => void;
  onSpeedChange: (speed: number) => void;
  onOpenVideoPlayer: () => void;
  onOpenVisualizerStage?: () => void;
  onToggleBarsMode?: () => void;
  onToggleSubtitlesQuick: () => void;
  onTriggerPip: () => void;
}

export function BottomPlayer({
  media,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  shuffle,
  repeatMode,
  playbackSpeed,
  showWaveform,
  queueOpen,
  eqOpen,
  subtitlesEnabled,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavorite,
  onToggleQueue,
  onToggleEq,
  onSpeedChange,
  onOpenVideoPlayer,
  onOpenVisualizerStage,
  onToggleBarsMode,
  onToggleSubtitlesQuick,
  onTriggerPip,
}: BottomPlayerProps) {
  const isVideo = media?.type === 'video';
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <footer className="shrink-0 bg-[#0C0E13] border-t border-[#222633] flex flex-col select-none z-30 overflow-hidden">
      {/* Full-Width 64-Bar Audio Visualizer Strip (Bars Mode) */}
      {showWaveform && (
        <div
          onClick={onOpenVisualizerStage}
          title="64-Bar Frequency Spectrum — Click to open Cinema Visualizer Stage"
          className="w-full h-7 bg-[#080A0F] border-b border-[#1A202E] px-4 py-1 cursor-pointer"
        >
          <BottomDockBarsVisualizer
            isPlaying={isPlaying && Boolean(media)}
            active={showWaveform}
            theme="carbon"
          />
        </div>
      )}

      <div className="h-[78px] px-4 flex items-center justify-between gap-4">
      {/* Left: Active Media Identity */}
      <div className="w-[200px] lg:w-[230px] xl:w-[260px] min-w-0 shrink-0 flex items-center gap-3">
        {media ? (
          <>
            <button
              type="button"
              onClick={onOpenVideoPlayer}
              className="shrink-0 group relative"
              title="Open Now Playing & Visualizer"
            >
              <ArtworkCover
                src={media.artworkPath}
                alt={media.title}
                type={media.type}
                className={isVideo ? 'w-16 h-11' : 'w-12 h-12'}
              />
              {isPlaying && !isVideo && (
                <div className="absolute inset-0 rounded-lg bg-black/35 flex items-end justify-center gap-0.5 pb-1.5 pointer-events-none">
                  <span className="w-0.5 h-3 bg-[#38BDF8] rounded-full carbon-eq-bar" style={{ animationDelay: '0ms' }} />
                  <span className="w-0.5 h-4 bg-[#1677FF] rounded-full carbon-eq-bar" style={{ animationDelay: '160ms' }} />
                  <span className="w-0.5 h-2.5 bg-[#7CE8FF] rounded-full carbon-eq-bar" style={{ animationDelay: '300ms' }} />
                </div>
              )}
            </button>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white truncate">{media.title}</div>
              <div className="text-xs text-[#94A3B8] truncate">
                {media.artist} · {media.format}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleFavorite(media.id)}
              aria-label="Toggle favorite"
              className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                media.isFavorite ? 'text-[#1677FF]' : 'text-[#888888] hover:text-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${media.isFavorite ? 'fill-current' : ''}`} />
            </button>
          </>
        ) : (
          <div className="text-xs text-[#777777]">Select a track or movie to begin playback</div>
        )}
      </div>

      {/* Center: Transport & Seek */}
      <div className="flex-1 min-w-0 max-w-[520px] flex flex-col items-center gap-1.5">
        <div className="flex items-center gap-3">
          {!isVideo && (
            <button
              type="button"
              onClick={onToggleShuffle}
              title="Shuffle"
              className={`p-1.5 rounded-lg transition-colors ${
                shuffle ? 'text-[#1677FF]' : 'text-[#888888] hover:text-white'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onPrev}
            disabled={!media}
            title="Previous (P)"
            className="p-1.5 rounded-lg text-[#CCCCCC] hover:text-white disabled:opacity-30"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!media}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-9 h-9 rounded-full bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_18px_rgba(22,119,255,0.45)] flex items-center justify-center transition-colors disabled:opacity-40"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!media}
            title="Next (N)"
            className="p-1.5 rounded-lg text-[#CCCCCC] hover:text-white disabled:opacity-30"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>
          {!isVideo && (
            <button
              type="button"
              onClick={onCycleRepeat}
              title={`Repeat: ${repeatMode}`}
              className={`p-1.5 rounded-lg transition-colors ${
                repeatMode !== 'off' ? 'text-[#1677FF]' : 'text-[#888888] hover:text-white'
              }`}
            >
              {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          )}
        </div>

        <div className="w-full flex items-center gap-2.5">
          <span className="text-[11px] font-mono-tabular text-[#94A3B8] w-10 text-right">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            disabled={!media}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Playback seek"
            className="flex-1 carbon-slider h-1 rounded-full disabled:opacity-40"
            style={{
              background: `linear-gradient(to right, #1677FF ${progressPct}%, #2A2F3D 0%)`,
            }}
          />
          <span className="text-[11px] font-mono-tabular text-[#64748B] w-10">
            {formatDuration(duration)}
          </span>
        </div>
      </div>

      {/* Right: Adaptive Mode Tools + Bars Visualizer Toggle + Volume */}
      <div className="shrink-0 flex items-center justify-end gap-1.5 sm:gap-2">
        {onToggleBarsMode && (
          <button
            type="button"
            onClick={onToggleBarsMode}
            title={showWaveform ? 'Hide 64-Bar Bottom Visualizer' : 'Show 64-Bar Bottom Visualizer'}
            aria-label="Toggle 64-bar audio visualizer"
            className={`px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 transition-colors shrink-0 ${
              showWaveform
                ? 'bg-[#131929] border-[#1677FF]/60 text-[#38BDF8]'
                : 'bg-[#12141B] border-[#252936] text-[#94A3B8] hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Bars</span>
          </button>
        )}

        {isVideo ? (
          <>
            <select
              value={playbackSpeed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              aria-label="Video speed"
              className="bg-[#242424] border border-[#303030] rounded px-1.5 py-1 text-[11px] font-mono-tabular text-white outline-none"
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
                <option key={s} value={s}>
                  {s}x
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onToggleSubtitlesQuick}
              title="Toggle Subtitles"
              className={`p-1.5 rounded-lg transition-colors ${
                subtitlesEnabled ? 'text-[#1677FF] bg-[#1A1D28]' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Captions className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onTriggerPip}
              title="Picture-in-Picture"
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white"
            >
              <PictureInPicture2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenVideoPlayer}
              title="Expand Cinema Viewport (F)"
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#2E8BFF]"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onToggleEq}
              title="Equalizer (E)"
              className={`p-1.5 rounded-lg transition-colors ${
                eqOpen ? 'text-[#1677FF] bg-[#1A1D28]' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleQueue}
              title="Play Queue"
              className={`p-1.5 rounded-lg transition-colors ${
                queueOpen ? 'text-[#1677FF] bg-[#1A1D28]' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <ListVideo className="w-4 h-4" />
            </button>
            {media && (
              <button
                type="button"
                onClick={onOpenVideoPlayer}
                title="Open Cinema Visualizer Stage"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#2E8BFF]"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            )}
          </>
        )}

        {/* Volume (supports up to 150% VLC software amplification) */}
        <div className="flex items-center gap-1.5 pl-1">
          <button
            type="button"
            onClick={onToggleMute}
            title="Mute (M)"
            className="p-1 text-[#94A3B8] hover:text-white"
          >
            {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1.5}
            step={0.02}
            value={isMuted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Master volume"
            className="w-20 carbon-slider h-1 rounded-full"
            style={{
              background: `linear-gradient(to right, ${
                !isMuted && volume > 1 ? '#38BDF8' : '#1677FF'
              } ${((isMuted ? 0 : volume) / 1.5) * 100}%, #2A2F3D 0%)`,
            }}
          />
          <span
            className={`text-[10px] font-mono-tabular w-9 text-right shrink-0 ${
              !isMuted && volume > 1.01 ? 'text-[#38BDF8] font-semibold' : 'text-[#94A3B8]'
            }`}
            title="Software amplification up to 150%"
          >
            {Math.round((isMuted ? 0 : volume) * 100)}%
          </span>
        </div>
      </div>
      </div>
    </footer>
  );
}
