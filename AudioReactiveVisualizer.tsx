import { useEffect, useRef } from 'react';
import { webAudioEngine } from '../audio/webAudioEngine';

export type VisualizerMode = 'radial' | 'bars';

interface Shockwave {
  radius: number;
  maxRadius: number;
  alpha: number;
  lineWidth: number;
}

interface Particle {
  angle: number;
  dist: number;
  speed: number;
  size: number;
  alpha: number;
  hue: 'cobalt' | 'cyan' | 'ice';
}

interface AudioReactiveVisualizerProps {
  isPlaying: boolean;
  mode: VisualizerMode;
  variant?: 'stage' | 'compact';
  centerRadius?: number;
  className?: string;
}

const BAND_COUNT = 72;

export function AudioReactiveVisualizer({
  isPlaying,
  mode,
  variant = 'stage',
  centerRadius = 76,
  className = '',
}: AudioReactiveVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedRef = useRef<Float32Array>(new Float32Array(BAND_COUNT));
  const peaksRef = useRef<Float32Array>(new Float32Array(BAND_COUNT));
  const shockwavesRef = useRef<Shockwave[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const prevBassRef = useRef<number>(0);
  const rotationRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (particlesRef.current.length === 0) {
      for (let i = 0; i < 64; i++) {
        particlesRef.current.push({
          angle: (Math.PI * 2 * i) / 64 + Math.random() * 0.25,
          dist: 0.16 + Math.random() * 0.72,
          speed: 0.0018 + Math.random() * 0.0045,
          size: 1.1 + Math.random() * 2.1,
          alpha: 0.25 + Math.random() * 0.65,
          hue: i % 3 === 0 ? 'ice' : i % 2 === 0 ? 'cyan' : 'cobalt',
        });
      }
    }

    let width = 0;
    let height = 0;
    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(canvas);

    let freqBuffer: Uint8Array<ArrayBuffer> | null = null;
    let timeBuffer: Uint8Array<ArrayBuffer> | null = null;
    let rafId = 0;

    const draw = () => {
      if (width === 0 || height === 0) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const analyser = webAudioEngine.getAnalyserNode();
      if (analyser) {
        if (!freqBuffer || freqBuffer.length !== analyser.frequencyBinCount) {
          freqBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
        if (!timeBuffer || timeBuffer.length !== analyser.fftSize) {
          timeBuffer = new Uint8Array(new ArrayBuffer(analyser.fftSize));
        }
      }

      const hasFreq = Boolean(isPlaying && analyser && freqBuffer && webAudioEngine.readFrequencyData(freqBuffer));
      const hasTime = Boolean(isPlaying && analyser && timeBuffer && webAudioEngine.readTimeDomainData(timeBuffer));

      const smoothed = smoothedRef.current;
      const peaks = peaksRef.current;
      const maxBin = freqBuffer ? Math.floor(freqBuffer.length * 0.82) : 128;

      let totalEnergy = 0;
      let bassEnergy = 0;
      const bassCount = 10;

      for (let i = 0; i < BAND_COUNT; i++) {
        let target = 0;
        if (hasFreq && freqBuffer) {
          const lowRatio = Math.pow(i / BAND_COUNT, 1.38);
          const highRatio = Math.pow((i + 1) / BAND_COUNT, 1.38);
          const startBin = Math.min(maxBin - 1, Math.floor(lowRatio * maxBin));
          const endBin = Math.max(startBin + 1, Math.min(maxBin, Math.ceil(highRatio * maxBin)));

          let maxVal = 0;
          for (let b = startBin; b < endBin; b++) {
            if (freqBuffer[b] > maxVal) maxVal = freqBuffer[b];
          }
          target = maxVal / 255;
        }

        const attack = reducedMotion ? 1 : 0.45;
        const release = reducedMotion ? 1 : 0.14;
        smoothed[i] += (target - smoothed[i]) * (target > smoothed[i] ? attack : release);
        totalEnergy += smoothed[i];
        if (i < bassCount) bassEnergy += smoothed[i];

        if (smoothed[i] > peaks[i]) {
          peaks[i] = smoothed[i];
        } else {
          peaks[i] = Math.max(smoothed[i], peaks[i] - 0.01);
        }
      }

      const avgEnergy = totalEnergy / BAND_COUNT;
      const avgBass = bassEnergy / bassCount;

      // Trigger beat shockwaves on bass punch
      if (!reducedMotion && hasFreq && avgBass > 0.34 && avgBass > prevBassRef.current * 1.15) {
        if (shockwavesRef.current.length < 6) {
          shockwavesRef.current.push({
            radius: Math.max(24, centerRadius * 0.95),
            maxRadius: Math.max(width, height) * 0.56,
            alpha: Math.min(0.85, 0.38 + avgBass * 0.5),
            lineWidth: 2.4,
          });
        }
      }
      prevBassRef.current = prevBassRef.current * 0.72 + avgBass * 0.28;

      ctx.clearRect(0, 0, width, height);

      if (variant === 'compact') {
        drawCompactBars(ctx, width, height, smoothed, peaks, hasFreq, timeBuffer, hasTime);
      } else {
        if (!reducedMotion) {
          rotationRef.current += 0.003 + avgEnergy * 0.012;
        }

        const cx = width / 2;
        const cy = height / 2;

        // Reactive background radial aura
        if (avgEnergy > 0.01) {
          const glowRadius = Math.max(width, height) * (0.36 + avgBass * 0.22);
          const bgGlow = ctx.createRadialGradient(cx, cy, centerRadius * 0.4, cx, cy, glowRadius);
          bgGlow.addColorStop(0, `rgba(22, 119, 255, ${0.22 + avgBass * 0.25})`);
          bgGlow.addColorStop(0.5, `rgba(56, 189, 248, ${0.08 + avgEnergy * 0.1})`);
          bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = bgGlow;
          ctx.fillRect(0, 0, width, height);
        }

        // Expanding shockwaves
        if (!reducedMotion) {
          const waves = shockwavesRef.current;
          for (let i = waves.length - 1; i >= 0; i--) {
            const w = waves[i];
            w.radius += 3.2 + avgBass * 5.5;
            w.alpha *= 0.955;
            if (w.alpha < 0.02 || w.radius > w.maxRadius) {
              waves.splice(i, 1);
              continue;
            }
            ctx.beginPath();
            ctx.arc(cx, cy, w.radius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(56, 189, 248, ${w.alpha})`;
            ctx.lineWidth = w.lineWidth;
            ctx.stroke();
          }
        }

        // Audio-reactive ambient particles
        if (!reducedMotion) {
          const maxDim = Math.max(width, height) * 0.56;
          for (const p of particlesRef.current) {
            p.angle += p.speed * (1 + avgEnergy * 4.2);
            p.dist += 0.0012 + avgBass * 0.008;
            if (p.dist > 1) p.dist = 0.16;

            const px = cx + Math.cos(p.angle) * (centerRadius * 0.8 + p.dist * maxDim);
            const py = cy + Math.sin(p.angle) * (centerRadius * 0.8 + p.dist * maxDim);
            const fade = Math.sin(p.dist * Math.PI);
            const alpha = p.alpha * fade * (0.25 + avgEnergy * 1.3);
            if (alpha <= 0.02) continue;

            ctx.beginPath();
            ctx.arc(px, py, p.size * (1 + avgBass * 0.65), 0, Math.PI * 2);
            ctx.fillStyle =
              p.hue === 'ice'
                ? `rgba(186, 230, 253, ${Math.min(0.95, alpha)})`
                : p.hue === 'cyan'
                  ? `rgba(56, 189, 248, ${Math.min(0.9, alpha)})`
                  : `rgba(22, 119, 255, ${Math.min(0.9, alpha)})`;
            ctx.fill();
          }
        }

        if (mode === 'radial') {
          drawRadialHalo(ctx, cx, cy, width, height, centerRadius, smoothed, peaks, rotationRef.current, avgBass);
        } else {
          drawMirrorBars(ctx, width, height, smoothed, peaks, avgBass);
        }
      }

      if (isPlaying || avgEnergy > 0.012 || shockwavesRef.current.length > 0) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [isPlaying, mode, variant, centerRadius]);

  return <canvas ref={canvasRef} className={`block w-full h-full pointer-events-none ${className}`} />;
}

function drawCompactBars(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  smoothed: Float32Array,
  peaks: Float32Array,
  active: boolean,
  timeBuffer: Uint8Array<ArrayBuffer> | null,
  hasTime: boolean,
) {
  const count = 48;
  const gap = 2;
  const barW = Math.max(2, (width - gap * (count - 1)) / count);
  const grad = ctx.createLinearGradient(0, height, 0, 0);
  grad.addColorStop(0, 'rgba(22, 119, 255, 0.45)');
  grad.addColorStop(0.55, '#1677FF');
  grad.addColorStop(1, '#38BDF8');

  for (let i = 0; i < count; i++) {
    // Symmetric center-out feel or smooth left-to-right spectrum
    const srcIdx = Math.min(smoothed.length - 1, Math.floor((i / count) * smoothed.length));
    const v = smoothed[srcIdx];
    const p = peaks[srcIdx];
    const barH = Math.max(2, v * (height - 5));
    const x = i * (barW + gap);
    const y = height - barH;

    ctx.fillStyle = active || v > 0.02 ? grad : 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, 1.5);
    ctx.fill();

    if (p > 0.08) {
      const py = Math.max(0, height - p * (height - 5) - 2.5);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.88)';
      ctx.fillRect(x, py, barW, 1.5);
    }
  }

  // Subtle top oscilloscope trace overlay
  if (hasTime && timeBuffer) {
    ctx.beginPath();
    const step = Math.max(1, Math.floor(timeBuffer.length / 96));
    let x = 0;
    const dx = width / (timeBuffer.length / step);
    for (let i = 0; i < timeBuffer.length; i += step) {
      const norm = (timeBuffer[i] - 128) / 128;
      const y = height * 0.42 + norm * (height * 0.34);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      x += dx;
    }
    ctx.strokeStyle = 'rgba(124, 232, 255, 0.5)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }
}

function drawRadialHalo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number,
  centerRadius: number,
  smoothed: Float32Array,
  peaks: Float32Array,
  rot: number,
  bass: number,
) {
  const minDim = Math.min(width, height);
  const baseR = Math.min(centerRadius + 10, minDim * 0.24) + bass * 8;
  const maxBarLen = Math.max(36, minDim * 0.28);
  const count = smoothed.length;

  // Inner luminous halo ring
  ctx.beginPath();
  ctx.arc(cx, cy, baseR - 3, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(56, 189, 248, ${0.35 + bass * 0.45})`;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot * 0.45);

  for (let i = 0; i < count; i++) {
    // Mirror low frequencies symmetrically on both halves for balanced aesthetic
    const mirrorIdx = i < count / 2 ? i * 2 : (count - 1 - i) * 2;
    const val = smoothed[Math.min(count - 1, mirrorIdx)];
    const peak = peaks[Math.min(count - 1, mirrorIdx)];
    const angle = (i / count) * Math.PI * 2;
    const len = 4 + val * maxBarLen;

    const x1 = Math.cos(angle) * baseR;
    const y1 = Math.sin(angle) * baseR;
    const x2 = Math.cos(angle) * (baseR + len);
    const y2 = Math.sin(angle) * (baseR + len);

    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, 'rgba(22, 119, 255, 0.72)');
    grad.addColorStop(0.65, '#1677FF');
    grad.addColorStop(1, '#7CE8FF');

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(2.5, (minDim / 180) * 1.4);
    ctx.lineCap = 'round';
    ctx.stroke();

    if (peak > 0.08) {
      const px = Math.cos(angle) * (baseR + 7 + peak * maxBarLen);
      const py = Math.sin(angle) * (baseR + 7 + peak * maxBarLen);
      ctx.beginPath();
      ctx.arc(px, py, 1.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.9)';
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMirrorBars(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  smoothed: Float32Array,
  peaks: Float32Array,
  bass: number,
) {
  const count = 64;
  const gap = Math.max(2, width * 0.004);
  const barW = Math.max(3, (width * 0.88 - gap * (count - 1)) / count);
  const startX = (width - (barW * count + gap * (count - 1))) / 2;
  const midY = height * 0.56;
  const maxHalfH = height * (0.34 + bass * 0.06);

  // Subtle horizon line
  ctx.beginPath();
  ctx.moveTo(startX, midY);
  ctx.lineTo(width - startX, midY);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  for (let i = 0; i < count; i++) {
    const distFromCenter = Math.abs(i - count / 2) / (count / 2);
    const binIdx = Math.min(smoothed.length - 1, Math.floor(distFromCenter * (smoothed.length - 1)));
    const val = smoothed[binIdx];
    const peak = peaks[binIdx];

    const h = Math.max(3, val * maxHalfH);
    const x = startX + i * (barW + gap);

    const topGrad = ctx.createLinearGradient(0, midY - h, 0, midY);
    topGrad.addColorStop(0, '#7CE8FF');
    topGrad.addColorStop(0.45, '#38BDF8');
    topGrad.addColorStop(1, '#1677FF');

    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.roundRect(x, midY - h, barW, h, 2);
    ctx.fill();

    // Soft mirrored reflection below horizon
    ctx.fillStyle = 'rgba(22, 119, 255, 0.26)';
    ctx.beginPath();
    ctx.roundRect(x, midY + 2, barW, h * 0.58, 2);
    ctx.fill();

    if (peak > 0.08) {
      const py = midY - peak * maxHalfH - 4;
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(x, py, barW, 2);
    }
  }
}

