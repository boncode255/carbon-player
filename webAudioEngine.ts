import type { AudioSettings } from '../types/media';
import { EQ_FREQUENCIES } from '../utils/formatters';

class WebAudioEngine {
  private ctx: AudioContext | null = null;
  private mediaNodes = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();
  private activeSource: MediaElementAudioSourceNode | null = null;
  private preampNode: GainNode | null = null;
  private compressorNode: DynamicsCompressorNode | null = null;
  private masterBoostNode: GainNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private analyser: AnalyserNode | null = null;
  private frequencyData: Uint8Array<ArrayBuffer> | null = null;
  private pendingBoost = 1;
  private gestureBound = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.gestureBound) {
      this.gestureBound = true;
      const unlockHandler = () => {
        if (this.ctx && this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
      };
      window.addEventListener('pointerdown', unlockHandler, { passive: true });
      window.addEventListener('keydown', unlockHandler, { passive: true });
      window.addEventListener('touchstart', unlockHandler, { passive: true });
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.preampNode = this.ctx.createGain();
      this.compressorNode = this.ctx.createDynamicsCompressor();
      this.masterBoostNode = this.ctx.createGain();
      this.masterBoostNode.gain.value = this.pendingBoost;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.minDecibels = -85;
      this.analyser.maxDecibels = -10;
      this.analyser.smoothingTimeConstant = 0.78;
      this.frequencyData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.filters = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        if (idx === 0) {
          filter.type = 'lowshelf';
        } else if (idx === EQ_FREQUENCIES.length - 1) {
          filter.type = 'highshelf';
        } else {
          filter.type = 'peaking';
          filter.Q.value = 1.4;
        }
        filter.frequency.value = freq;
        filter.gain.value = 0;
        return filter;
      });

      // Chain: source -> preamp -> filter[0..9] -> compressor -> masterBoost -> analyser -> destination
      let prev: AudioNode = this.preampNode;
      for (const filter of this.filters) {
        prev.connect(filter);
        prev = filter;
      }
      prev.connect(this.compressorNode);
      this.compressorNode.connect(this.masterBoostNode);
      this.masterBoostNode.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    return this.ctx;
  }

  /**
   * Call synchronously inside click/keydown handlers to guarantee AudioContext unlocks under autoplay policies.
   */
  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  public attachElement(element: HTMLMediaElement, settings: AudioSettings): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    let sourceNode = this.mediaNodes.get(element);
    if (!sourceNode) {
      try {
        sourceNode = ctx.createMediaElementSource(element);
        this.mediaNodes.set(element, sourceNode);
      } catch {
        // Element already captured or unsupported; leave native output intact
        return;
      }
    }

    if (this.activeSource && this.activeSource !== sourceNode) {
      try {
        this.activeSource.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }

    if (this.activeSource !== sourceNode && this.preampNode) {
      sourceNode.connect(this.preampNode);
      this.activeSource = sourceNode;
    }

    if (this.masterBoostNode) {
      this.masterBoostNode.gain.setTargetAtTime(this.pendingBoost, ctx.currentTime, 0.015);
    }

    this.applySettings(settings);
  }

  public resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  public setMasterBoost(multiplier: number): void {
    const clamped = Math.max(0, Math.min(2, multiplier));
    this.pendingBoost = clamped;
    if (!this.ctx || !this.masterBoostNode) return;
    this.masterBoostNode.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.015);
  }

  public applySettings(settings: AudioSettings): void {
    if (!this.ctx || !this.preampNode || !this.compressorNode) return;
    const now = this.ctx.currentTime;

    const preampDb = settings.eqEnabled ? settings.preamp : 0;
    const linearGain = Math.pow(10, preampDb / 20);
    this.preampNode.gain.setTargetAtTime(linearGain, now, 0.02);

    this.filters.forEach((filter, idx) => {
      const targetGain = settings.eqEnabled ? settings.bands[idx] ?? 0 : 0;
      filter.gain.setTargetAtTime(targetGain, now, 0.02);
    });

    if (settings.normalization) {
      this.compressorNode.threshold.setTargetAtTime(-20, now, 0.03);
      this.compressorNode.ratio.setTargetAtTime(4, now, 0.03);
      this.compressorNode.knee.setTargetAtTime(18, now, 0.03);
    } else {
      this.compressorNode.threshold.setTargetAtTime(0, now, 0.03);
      this.compressorNode.ratio.setTargetAtTime(1, now, 0.03);
    }
  }

  public getAnalyserNode(): AnalyserNode | null {
    return this.analyser;
  }

  public readFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public readTimeDomainData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteTimeDomainData(target);
    return true;
  }

  public getBandEnergies(): { bass: number; mid: number; treble: number; overall: number } {
    if (!this.analyser || !this.frequencyData) {
      return { bass: 0, mid: 0, treble: 0, overall: 0 };
    }
    this.analyser.getByteFrequencyData(this.frequencyData);
    const len = this.frequencyData.length;
    const bassEnd = Math.max(1, Math.floor(len * 0.08));
    const midEnd = Math.max(bassEnd + 1, Math.floor(len * 0.38));
    const trebleEnd = Math.max(midEnd + 1, Math.floor(len * 0.85));

    const avgRange = (start: number, end: number) => {
      let sum = 0;
      for (let i = start; i < end; i++) sum += this.frequencyData![i];
      return sum / (Math.max(1, end - start) * 255);
    };

    const bass = avgRange(0, bassEnd);
    const mid = avgRange(bassEnd, midEnd);
    const treble = avgRange(midEnd, trebleEnd);
    return {
      bass,
      mid,
      treble,
      overall: bass * 0.5 + mid * 0.35 + treble * 0.15,
    };
  }

  public getSpectrumBars(barCount = 32): number[] {
    if (!this.analyser || !this.frequencyData) {
      return new Array(barCount).fill(0);
    }
    this.analyser.getByteFrequencyData(this.frequencyData);
    const out: number[] = [];
    const usableBins = Math.max(barCount, Math.floor(this.frequencyData.length * 0.78));
    for (let i = 0; i < barCount; i++) {
      const start = Math.floor((i / barCount) * usableBins);
      const end = Math.max(start + 1, Math.floor(((i + 1) / barCount) * usableBins));
      let sum = 0;
      for (let j = start; j < end && j < this.frequencyData.length; j++) {
        sum += this.frequencyData[j];
      }
      out.push(sum / ((end - start) * 255));
    }
    return out;
  }

  public async setOutputDevice(element: HTMLMediaElement, deviceId: string): Promise<boolean> {
    const mediaEl = element as HTMLMediaElement & { setSinkId?: (id: string) => Promise<void> };
    if (typeof mediaEl.setSinkId !== 'function') return false;
    try {
      await mediaEl.setSinkId(deviceId === 'default' ? '' : deviceId);
      return true;
    } catch {
      return false;
    }
  }
}

export const webAudioEngine = new WebAudioEngine();
