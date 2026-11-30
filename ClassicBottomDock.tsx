import { useRef } from 'react';
import {
  BarChart3,
  Captions,
  ListMusic,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { webAudioEngine } from '../audio/webAudioEngine';
import type { MediaItem, RepeatMode } from '../types/media';
import { formatDuration } from '../utils/formatters';
import { BottomDockBarsVisualizer } from './BottomDockBarsVisualizer';

interface ClassicBottomDockProps {
  media: MediaItem | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  playbackSpeed: number;
  subtitlesEnabled?: boolean;
  visualizerMode?: 'radial' | 'bars';
  showVisualizerSwitcher?: boolean;
  barsMode?: boolean;
  eqActive?: boolean;
  queueActive?: boolean;
  onTogglePlay: () => void;
  onStop: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFullscreen: () => void;
  onToggleEq: () => void;
  onToggleQueue: () => void;
  onToggleBarsMode?: () => void;
  onSpeedChange?: (speed: number) => void;
  onToggleSubtitles?: () => void;
  onVisualizerModeChange?: (mode: 'radial' | 'bars') => void;
}

const RAMP_STEPS = 14;

export function ClassicBottomDock({
  media,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  shuffle,
  repeatMode,
  playbackSpeed,
  subtitlesEnabled = false,
  visualizerMode = 'radial',
  showVisualizerSwitcher = false,
  barsMode = true,
  eqActive = false,
  queueActive = false,
  onTogglePlay,
  onStop,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFullscreen,
  onToggleEq,
  onToggleQueue,
  onToggleBarsMode,
  onSpeedChange,
  onToggleSubtitles,
  onVisualizerModeChange,
}: ClassicBottomDockProps) {
  const rampRef = useRef<HTMLDivElement | null>(null);

  const totalDur = Math.max(duration || media?.duration || 0, 0);
  const progressPct = totalDur > 0 ? Math.min(100, (currentTime / totalDur) * 100) : 0;
  const effectiveVol = isMuted ? 0 : volume;
  const volPct = Math.round(effectiveVol * 100);
  const isVideo = media?.type === 'video';

  const updateVolumeFromPointer = (clientX: number) => {
    const el = rampRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(rect.width, 1)));
    const nextVol = Math.round(ratio * 1.5 * 50) / 50; // 0.00 .. 1.50 in 2% steps
    onVolumeChange(nextVol);
  };

  return (
    <footer
      className="shrink-0 select-none z-30 border-t border-[#9E9E9E] text-[#222222]"
      style={{
        background: 'linear-gradient(180deg, #F4F4F4 0%, #E5E5E5 58%, #D6D6D6 100%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.85)',
      }}
    >
      {/* Full-Width 64-Bar Audio Visualizer Strip (Bars Mode) */}
      {barsMode && (
        <div className="w-full h-7 bg-[#090D16] border-b border-[#949494] px-3 py-1">
          <BottomDockBarsVisualizer
            isPlaying={isPlaying && Boolean(media)}
            active={barsMode}
            theme="classic"
          />
        </div>
      )}

      {/* Top Row: Full-Width Classic Seek Slider */}
      <div className="px-3 pt-1.5 pb-1 flex items-center gap-2.5">
        <span className="text-[11px] font-mono-tabular text-[#3A3A3A] w-11 text-right shrink-0">
          {formatDuration(currentTime)}
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(totalDur, 1)}
          step={0.1}
          disabled={!media}
          value={Math.min(currentTime, Math.max(totalDur, 1))}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Playback timeline"
          className="flex-1 h-2 rounded-full appearance-none cursor-pointer disabled:opacity-45 classic-seek-slider"
          style={{
            background: `linear-gradient(to right, #1677FF ${progressPct}%, #C2C2C2 0%)`,
          }}
        />
        <span className="text-[11px] font-mono-tabular text-[#3A3A3A] w-11 shrink-0">
          {formatDuration(totalDur)}
        </span>
      </div>

      {/* Bottom Row: Classic Transport Cluster + Stepped Triangle Volume Ramp */}
      <div className="px-3 pb-1.5 pt-0.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {/* Play / Pause Primary Button */}
          <button
            type="button"
            onClick={() => {
              webAudioEngine.unlock();
              onTogglePlay();
            }}
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-8 h-7 rounded-[4px] border border-[#AEAEAE] bg-gradient-to-b from-[#FDFDFD] to-[#DFDFDF] hover:from-white hover:to-[#E8E8E8] active:from-[#D4D4D4] active:to-[#E2E2E2] shadow-[inset_0_1px_0_#FFFFFF] flex items-center justify-center text-[#1F1F1F] shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
          </button>

          {/* Prev | Stop | Next Group */}
          <div className="inline-flex items-center rounded-[4px] border border-[#AEAEAE] overflow-hidden shadow-[inset_0_1px_0_#FFFFFF] shrink-0">
            <button
              type="button"
              onClick={onPrev}
              disabled={!media}
              title="Previous (P)"
              aria-label="Previous"
              className="w-7 h-7 bg-gradient-to-b from-[#FBFBFB] to-[#DEDEDE] hover:from-white hover:to-[#E8E8E8] disabled:opacity-40 flex items-center justify-center text-[#262626] border-r border-[#BEBEBE]"
            >
              <SkipBack className="w-3.5 h-3.5 fill-current" />
            </button>
            <button
              type="button"
              onClick={onStop}
              disabled={!media}
              title="Stop"
              aria-label="Stop"
              className="w-7 h-7 bg-gradient-to-b from-[#FBFBFB] to-[#DEDEDE] hover:from-white hover:to-[#E8E8E8] disabled:opacity-40 flex items-center justify-center text-[#262626] border-r border-[#BEBEBE]"
            >
              <Square className="w-3 h-3 fill-current" />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!media}
              title="Next (N)"
              aria-label="Next"
              className="w-7 h-7 bg-gradient-to-b from-[#FBFBFB] to-[#DEDEDE] hover:from-white hover:to-[#E8E8E8] disabled:opacity-40 flex items-center justify-center text-[#262626]"
            >
              <SkipForward className="w-3.5 h-3.5 fill-current" />
            </button>
          </div>

          {/* Stage/Fullscreen | Equalizer | Playlist/Library Group */}
          <div className="inline-flex items-center rounded-[4px] border border-[#AEAEAE] overflow-hidden shadow-[inset_0_1px_0_#FFFFFF] shrink-0">
            <button
              type="button"
              onClick={onToggleFullscreen}
              title="Toggle Stage / Fullscreen (F)"
              aria-label="Fullscreen or Stage"
              className="w-7 h-7 bg-gradient-to-b from-[#FBFBFB] to-[#DEDEDE] hover:from-white hover:to-[#E8E8E8] flex items-center justify-center text-[#262626] border-r border-[#BEBEBE]"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleEq}
              title="Audio Effects & Equalizer (E)"
              aria-label="Equalizer"
              className={`w-7 h-7 flex items-center justify-center border-r border-[#BEBEBE] ${
                eqActive
                  ? 'bg-[#D2E4FF] text-[#0B57D0] shadow-inner'
                  : 'bg-gradient-to-b from-[#FBFBFB] to-[#DEDEDE] hover:from-white hover:to-[#E8E8E8] text-[#262626]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleQueue}
              title="Toggle Library & Playlist"
              aria-label="Library and Playlist"
              className={`w-7 h-7 flex items-center justify-center ${
                queueActive
                  ? 'bg-[#D2E4FF] text-[#0B57D0] shadow-inner'
                  : 'bg-gradient-to-b from-[#FBFBFB] to-[#DEDEDE] hover:from-white hover:to-[#E8E8E8] text-[#262626]'
              }`}
            >
              <ListMusic className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Repeat | Shuffle Toggle Group */}
          <div className="inline-flex items-center rounded-[4px] border border-[#AEAEAE] overflow-hidden shadow-[inset_0_1px_0_#FFFFFF] shrink-0">
            <button
              type="button"
              onClick={onCycleRepeat}
              title={`Repeat: ${repeatMode}`}
              aria-label="Repeat"
              className={`w-7 h-7 flex items-center justify-center border-r border-[#BEBEBE] ${
                repeatMode !== 'off'
                  ? 'bg-[#D2E4FF] text-[#0B57D0] shadow-inner'
                  : 'bg-gradient-to-b from-[#FBFBFB] to-[#DEDEDE] hover:from-white hover:to-[#E8E8E8] text-[#262626]'
              }`}
            >
              {repeatMode === 'one' ? <Repeat1 className="w-3.5 h-3.5" /> : <Repeat className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onToggleShuffle}
              title="Shuffle"
              aria-label="Shuffle"
              className={`w-7 h-7 flex items-center justify-center ${
                shuffle
                  ? 'bg-[#D2E4FF] text-[#0B57D0] shadow-inner'
                  : 'bg-gradient-to-b from-[#FBFBFB] to-[#DEDEDE] hover:from-white hover:to-[#E8E8E8] text-[#262626]'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Optional Bottom Dock Bars Mode Toggle */}
          {onToggleBarsMode && (
            <button
              type="button"
              onClick={onToggleBarsMode}
              title={barsMode ? 'Hide Dock Bars Visualizer' : 'Show 64-Bar Dock Visualizer'}
              aria-label="Toggle 64-bar audio visualizer"
              className={`px-2 h-7 rounded-[4px] border border-[#AEAEAE] text-[11px] font-medium inline-flex items-center gap-1 shrink-0 ${
                barsMode
                  ? 'bg-[#D2E4FF] text-[#0B57D0] shadow-inner'
                  : 'bg-gradient-to-b from-[#FBFBFB] to-[#DEDEDE] hover:from-white hover:to-[#E8E8E8] text-[#262626]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Bars</span>
            </button>
          )}

          {/* Optional Video / Visualizer Mode Tools */}
          {showVisualizerSwitcher && onVisualizerModeChange && (
            <div className="hidden sm:inline-flex items-center rounded-[4px] border border-[#AEAEAE] overflow-hidden shadow-[inset_0_1px_0_#FFFFFF] shrink-0">
              {(['radial', 'bars'] as const).map((m, idx) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onVisualizerModeChange(m)}
                  className={`px-2 h-7 text-[11px] font-medium capitalize ${idx === 0 ? 'border-r border-[#BEBEBE]' : ''} ${
                    visualizerMode === m
                      ? 'bg-[#1677FF] text-white'
                      : 'bg-gradient-to-b from-[#FBFBFB] to-[#DEDEDE] text-[#262626] hover:from-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          )}

          {isVideo && onToggleSubtitles && (
            <button
              type="button"
              onClick={onToggleSubtitles}
              title="Toggle Subtitles"
              className={`px-2 h-7 rounded-[4px] border border-[#AEAEAE] text-[11px] font-medium inline-flex items-center gap-1 shrink-0 ${
                subtitlesEnabled
                  ? 'bg-[#D2E4FF] text-[#0B57D0]'
                  : 'bg-gradient-to-b from-[#FBFBFB] to-[#DEDEDE] text-[#262626]'
              }`}
            >
              <Captions className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sub</span>
            </button>
          )}

          {media && onSpeedChange && (
            <select
              value={playbackSpeed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              aria-label="Playback speed"
              className="hidden md:block h-7 px-1.5 rounded-[4px] border border-[#AEAEAE] bg-[#F4F4F4] text-[11px] font-mono-tabular text-[#222222] outline-none shrink-0"
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
                <option key={s} value={s}>
                  {s}x
                </option>
              ))}
            </select>
          )}

          {/* Active Media Title */}
          {media && (
            <div className="hidden lg:block min-w-0 pl-2 text-[11px] text-[#3B3B3B] truncate">
              <span className="font-semibold text-[#181818]">{media.title}</span>
              {media.artist ? <span className="text-[#555555]"> — {media.artist}</span> : null}
            </div>
          )}
        </div>

        {/* Right: Classic Speaker Mute + Stepped Diagonal Triangle Volume Wedge */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            title="Mute / Unmute (M)"
            aria-label="Mute or unmute"
            className="p-1 rounded hover:bg-black/10 text-[#2E2E2E]"
          >
            {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <div
            ref={rampRef}
            role="slider"
            tabIndex={0}
            aria-label="Master volume"
            aria-valuemin={0}
            aria-valuemax={150}
            aria-valuenow={volPct}
            title={`Volume: ${volPct}% (drag across triangle wedge up to 150%)`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              updateVolumeFromPointer(e.clientX);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1) {
                updateVolumeFromPointer(e.clientX);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                e.preventDefault();
                onVolumeChange(Math.min(1.5, Number((volume + 0.05).toFixed(2))));
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                e.preventDefault();
                onVolumeChange(Math.max(0, Number((volume - 0.05).toFixed(2))));
              }
            }}
            className="relative w-[88px] h-[22px] flex items-end gap-[2px] cursor-pointer py-0.5"
          >
            {Array.from({ length: RAMP_STEPS }).map((_, idx) => {
              const stepRatio = (idx + 1) / RAMP_STEPS;
              const volRatio = effectiveVol / 1.5;
              const active = volRatio >= stepRatio - 0.03;
              const isOverdrive = stepRatio > 1 / 1.5;
              const barPct = Math.round(((idx + 1) / RAMP_STEPS) * 100);
              return (
                <div
                  key={idx}
                  className="flex-1 rounded-t-[1px] transition-colors"
                  style={{
                    height: `${Math.max(18, barPct)}%`,
                    backgroundColor: active
                      ? isOverdrive
                        ? '#F59E0B'
                        : '#22C55E'
                      : '#B5B5B5',
                  }}
                />
              );
            })}
          </div>

          <span
            className={`text-[10px] font-mono-tabular w-9 text-right ${
              !isMuted && volume > 1.01 ? 'text-[#B45309] font-bold' : 'text-[#3B3B3B]'
            }`}
          >
            {volPct}%
          </span>
        </div>
      </div>

      {/* Bottom Bevel Status Strip */}
      <div className="px-3 py-0.5 border-t border-[#C4C4C4] bg-[#DEDEDE] flex items-center justify-between text-[10px] text-[#4A4A4A]">
        <span className="truncate">
          {media ? `${media.title} · ${media.format}${playbackSpeed !== 1 ? ` · ${playbackSpeed}x` : ''}` : 'CARBON PLAYER'}
        </span>
        <span className="font-mono-tabular shrink-0 ml-4">
          {formatDuration(currentTime)} / {formatDuration(totalDur)}
        </span>
      </div>
    </footer>
  );
}
