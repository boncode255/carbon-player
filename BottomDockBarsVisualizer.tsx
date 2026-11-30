import { useEffect, useRef } from 'react';
import { webAudioEngine } from '../audio/webAudioEngine';

const BAR_COUNT = 64;

interface BottomDockBarsVisualizerProps {
  isPlaying: boolean;
  active?: boolean;
  theme?: 'classic' | 'carbon';
  className?: string;
}

export function BottomDockBarsVisualizer({
  isPlaying,
  active = true,
  theme = 'carbon',
  className = '',
}: BottomDockBarsVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedRef = useRef<Float32Array>(new Float32Array(BAR_COUNT));
  const peaksRef = useRef<Float32Array>(new Float32Array(BAR_COUNT));
  const bassEnvRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let barGradient: CanvasGradient | null = null;
    let freqBuffer: Uint8Array<ArrayBuffer> | null = null;
    let rafId = 0;

    const rebuildGradient = () => {
      if (height <= 0) return;
      const grad = ctx.createLinearGradient(0, height, 0, 0);
      if (theme === 'classic') {
        grad.addColorStop(0, '#0E5FD8');
        grad.addColorStop(0.55, '#1677FF');
        grad.addColorStop(1, '#38BDF8');
      } else {
        grad.addColorStop(0, 'rgba(22, 119, 255, 0.72)');
        grad.addColorStop(0.55, '#1677FF');
        grad.addColorStop(1, '#7CE8FF');
      }
      barGradient = grad;
    };

    const clearCanvas = () => {
      if (width > 0 && height > 0) {
        ctx.clearRect(0, 0, width, height);
      }
    };

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildGradient();
      if (!isPlaying || !active) {
        clearCanvas();
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(canvas);

    // Only run 60fps loop when audio/media is actively playing
    if (!isPlaying || !active) {
      smoothedRef.current.fill(0);
      peaksRef.current.fill(0);
      bassEnvRef.current = 0;
      clearCanvas();
      return () => {
        ro.disconnect();
      };
    }

    const renderFrame = () => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      if (width > 0 && height > 0) {
        const analyser = webAudioEngine.getAnalyserNode();
        if (analyser && (!freqBuffer || freqBuffer.length !== analyser.frequencyBinCount)) {
          freqBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }

        const hasFreq = Boolean(analyser && freqBuffer && webAudioEngine.readFrequencyData(freqBuffer));
        const smoothed = smoothedRef.current;
        const peaks = peaksRef.current;
        const maxBin = freqBuffer ? Math.floor(freqBuffer.length * 0.84) : 128;

        // Beat detection on sub-bass & kick bins
        let bassInstant = 0;
        if (hasFreq && freqBuffer) {
          const bassBins = Math.min(6, maxBin);
          for (let b = 0; b < bassBins; b++) {
            bassInstant += freqBuffer[b];
          }
          bassInstant /= Math.max(1, bassBins) * 255;
        }
        bassEnvRef.current = bassEnvRef.current * 0.82 + bassInstant * 0.18;
        const beatBoost =
          !reducedMotion && bassInstant > 0.22 && bassInstant > bassEnvRef.current * 1.12
            ? Math.min(0.24, (bassInstant - bassEnvRef.current) * 0.9)
            : 0;

        ctx.clearRect(0, 0, width, height);

        const gap = Math.max(1.5, Math.min(3.5, width / (BAR_COUNT * 4.5)));
        const barWidth = Math.max(1.5, (width - gap * (BAR_COUNT - 1)) / BAR_COUNT);
        const usableHeight = Math.max(4, height - 3);
        const attack = reducedMotion ? 1 : 0.54;
        const release = reducedMotion ? 1 : 0.18;

        ctx.fillStyle = barGradient || '#1677FF';

        for (let i = 0; i < BAR_COUNT; i++) {
          let target = 0;
          if (hasFreq && freqBuffer) {
            const lowRatio = Math.pow(i / BAR_COUNT, 1.35);
            const highRatio = Math.pow((i + 1) / BAR_COUNT, 1.35);
            const startBin = Math.min(maxBin - 1, Math.floor(lowRatio * maxBin));
            const endBin = Math.max(startBin + 1, Math.min(maxBin, Math.ceil(highRatio * maxBin)));

            let maxVal = 0;
            for (let b = startBin; b < endBin; b++) {
              if (freqBuffer[b] > maxVal) maxVal = freqBuffer[b];
            }
            target = Math.min(1, maxVal / 255 + beatBoost * (1 - i / (BAR_COUNT * 1.3)));
          }

          smoothed[i] += (target - smoothed[i]) * (target > smoothed[i] ? attack : release);

          if (smoothed[i] > peaks[i]) {
            peaks[i] = smoothed[i];
          } else {
            peaks[i] = Math.max(smoothed[i], peaks[i] - 0.015);
          }

          const barH = Math.max(2, smoothed[i] * usableHeight);
          const x = i * (barWidth + gap);
          const y = height - barH;
          ctx.fillRect(x, y, barWidth, barH);
        }

        // Peak caps pass (batched fillStyle to avoid state switches per bar)
        ctx.fillStyle = theme === 'classic' ? 'rgba(124, 232, 255, 0.92)' : 'rgba(186, 230, 253, 0.9)';
        for (let i = 0; i < BAR_COUNT; i++) {
          const p = peaks[i];
          if (p > 0.06) {
            const x = i * (barWidth + gap);
            const py = Math.max(0, height - p * usableHeight - 2);
            ctx.fillRect(x, py, barWidth, 1.5);
          }
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!rafId) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      ro.disconnect();
    };
  }, [isPlaying, active, theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="64-bar audio visualizer"
      className={`block w-full h-full pointer-events-none ${className}`}
    />
  );
}
