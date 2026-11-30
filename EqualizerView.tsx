import { useEffect, useRef } from 'react';
import { RotateCcw, SlidersHorizontal, Volume2 } from 'lucide-react';
import { webAudioEngine } from '../audio/webAudioEngine';
import type { AudioSettings, EqPresetName } from '../types/media';
import { EQ_FREQUENCY_LABELS, EQ_PRESETS } from '../utils/formatters';

interface EqualizerViewProps {
  settings: AudioSettings;
  onChange: (next: AudioSettings) => void;
  audioOutputs: MediaDeviceInfo[];
  isPlaying: boolean;
}

const PRESET_LIST: EqPresetName[] = [
  'Flat',
  'Rock',
  'Pop',
  'Jazz',
  'Classical',
  'Electronic',
  'Bass Boost',
  'Treble Boost',
  'Vocal',
  'Custom',
];

export function EqualizerView({ settings, onChange, audioOutputs, isPlaying }: EqualizerViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Subtle background grid
          ctx.strokeStyle = '#252525';
          ctx.lineWidth = 1;
          for (let y = 0.25; y < 1; y += 0.25) {
            ctx.beginPath();
            ctx.moveTo(0, h * y);
            ctx.lineTo(w, h * y);
            ctx.stroke();
          }

          const bars = webAudioEngine.getSpectrumBars(48);
          const barW = w / bars.length;
          bars.forEach((amp, i) => {
            const val = isPlaying ? Math.max(0.04, amp) : 0.04;
            const barH = val * (h - 12);
            const x = i * barW + 2;
            const y = h - barH;
            ctx.fillStyle = amp > 0.72 ? '#38BDF8' : '#1677FF';
            ctx.fillRect(x, y, Math.max(2, barW - 4), barH);
          });
        }
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const handleBandChange = (index: number, value: number) => {
    const nextBands = [...settings.bands];
    nextBands[index] = value;
    onChange({
      ...settings,
      preset: 'Custom',
      bands: nextBands,
    });
  };

  const handlePresetSelect = (preset: EqPresetName) => {
    if (preset === 'Custom') {
      onChange({ ...settings, preset: 'Custom' });
      return;
    }
    onChange({
      ...settings,
      preset,
      bands: [...EQ_PRESETS[preset]],
    });
  };

  return (
    <div className="p-6 max-w-[1200px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">10-Band Parametric Equalizer & DSP</h1>
          <div className="text-xs text-[#94A3B8] mt-1">
            Real-time Web Audio biquad filter bank · Persisted to SQLite
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onChange({ ...settings, eqEnabled: !settings.eqEnabled })}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              settings.eqEnabled
                ? 'bg-[#1677FF] border-[#1677FF] text-white'
                : 'bg-[#1A1D28] border-[#252936] text-[#94A3B8]'
            }`}
          >
            {settings.eqEnabled ? 'EQ Active' : 'EQ Bypassed'}
          </button>
          <button
            type="button"
            onClick={() => handlePresetSelect('Flat')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-xs text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Flat
          </button>
        </div>
      </div>

      {/* Live Spectrum Analyzer */}
      <div className="bg-[#161616] border border-[#303030] rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-[#AAAAAA] flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#1677FF]" />
            Real-Time FFT Output Spectrum
          </span>
          <span className="text-xs font-mono-tabular text-[#888888]">
            Preset: <span className="text-white">{settings.preset}</span>
          </span>
        </div>
        <canvas ref={canvasRef} width={960} height={110} className="w-full h-[110px] rounded-lg bg-[#101010]" />
      </div>

      {/* Presets Strip */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#191919] border border-[#303030] rounded-xl">
        {PRESET_LIST.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => handlePresetSelect(preset)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              settings.preset === preset
                ? 'bg-[#242424] text-[#1677FF] border border-[#303030]'
                : 'text-[#AAAAAA] hover:text-white border border-transparent'
            }`}
          >
            {preset}
          </button>
        ))}
      </div>

      {/* 10-Band Equalizer Sliders + Preamp */}
      <div className="bg-[#191919] border border-[#303030] rounded-xl p-6">
        <div className="grid grid-cols-11 gap-2 sm:gap-4 items-end">
          {/* Preamp */}
          <div className="flex flex-col items-center gap-3 pr-2 border-r border-[#2C2C2C]">
            <span className="text-[11px] font-mono-tabular text-[#1677FF]">
              {settings.preamp > 0 ? `+${settings.preamp.toFixed(1)}` : settings.preamp.toFixed(1)} dB
            </span>
            <div className="h-44 flex items-center justify-center">
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={settings.preamp}
                onChange={(e) => onChange({ ...settings, preamp: Number(e.target.value) })}
                aria-label="Preamp gain"
                className="w-40 -rotate-90 carbon-slider accent-[#1677FF]"
                style={{ background: '#303030', borderRadius: '9999px', height: '4px' }}
              />
            </div>
            <span className="text-[11px] font-semibold text-white">Preamp</span>
          </div>

          {/* 10 Frequency Bands */}
          {EQ_FREQUENCY_LABELS.map((label, idx) => {
            const val = settings.bands[idx] ?? 0;
            return (
              <div key={label} className="flex flex-col items-center gap-3">
                <span className="text-[11px] font-mono-tabular text-[#AAAAAA]">
                  {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
                </span>
                <div className="h-44 flex items-center justify-center">
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={val}
                    onChange={(e) => handleBandChange(idx, Number(e.target.value))}
                    aria-label={`${label} Hz band`}
                    className="w-40 -rotate-90 carbon-slider accent-[#1677FF]"
                    style={{ background: '#303030', borderRadius: '9999px', height: '4px' }}
                  />
                </div>
                <span className="text-[11px] font-mono-tabular text-[#AAAAAA]">{label}Hz</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Advanced Audio Processing */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#191919] border border-[#303030] rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Playback Dynamics & Transitions</h2>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm text-white">Gapless Playback</div>
              <div className="text-xs text-[#888888]">Eliminate silence gaps between consecutive album tracks</div>
            </div>
            <input
              type="checkbox"
              checked={settings.gapless}
              onChange={(e) => onChange({ ...settings, gapless: e.target.checked })}
              className="w-4 h-4 accent-[#1677FF]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm text-white">Audio Normalization (Dynamics Compressor)</div>
              <div className="text-xs text-[#888888]">Balance loud peaks and quiet passages in real time</div>
            </div>
            <input
              type="checkbox"
              checked={settings.normalization}
              onChange={(e) => onChange({ ...settings, normalization: e.target.checked })}
              className="w-4 h-4 accent-[#1677FF]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm text-white">ReplayGain Metadata Honor</div>
              <div className="text-xs text-[#888888]">Apply track/album loudness tags when available</div>
            </div>
            <input
              type="checkbox"
              checked={settings.replayGain}
              onChange={(e) => onChange({ ...settings, replayGain: e.target.checked })}
              className="w-4 h-4 accent-[#1677FF]"
            />
          </label>
        </div>

        <div className="bg-[#191919] border border-[#303030] rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Crossfade & Output Routing</h2>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-white">Crossfade Duration</span>
              <span className="font-mono-tabular text-[#1677FF]">{settings.crossfadeSeconds}s</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={settings.crossfadeSeconds}
              onChange={(e) => onChange({ ...settings, crossfadeSeconds: Number(e.target.value) })}
              className="w-full carbon-slider bg-[#303030] rounded-full h-1"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-white flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#1677FF]" />
              Audio Output Device
            </label>
            <select
              value={settings.outputDeviceId}
              onChange={(e) => onChange({ ...settings, outputDeviceId: e.target.value })}
              className="w-full bg-[#121212] border border-[#303030] focus:border-[#1677FF] rounded-lg px-3 py-2 text-xs text-white outline-none"
            >
              <option value="default">System Default Output</option>
              {audioOutputs.map((dev) => (
                <option key={dev.deviceId} value={dev.deviceId}>
                  {dev.label || `Audio Device (${dev.deviceId.slice(0, 8)})`}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
