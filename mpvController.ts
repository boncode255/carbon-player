import { ChildProcess, spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import net from 'node:net';
import path from 'node:path';
import type { AudioSettings } from '../../src/types/media';
import { EQ_FREQUENCIES } from '../../src/utils/formatters';

export interface MpvStatus {
  timePos: number;
  duration: number;
  paused: boolean;
  volume: number;
  speed: number;
  eofReached: boolean;
}

export class MpvController extends EventEmitter {
  private proc: ChildProcess | null = null;
  private socket: net.Socket | null = null;
  private pipePath: string;
  private requestId = 1;
  private buffer = '';
  private mpvBinary: string;

  constructor(mpvBinaryPath?: string) {
    super();
    this.pipePath =
      process.platform === 'win32'
        ? `\\\\.\\pipe\\carbon-mpv-ipc-${process.pid}`
        : `/tmp/carbon-mpv-ipc-${process.pid}.sock`;
    this.mpvBinary = mpvBinaryPath || (process.platform === 'win32' ? 'mpv.exe' : 'mpv');
  }

  public async start(wid?: number): Promise<void> {
    if (this.proc) return;

    const args = [
      '--idle=yes',
      '--keep-open=yes',
      '--no-terminal',
      '--force-window=no',
      '--hwdec=auto-safe',
      '--gapless-audio=yes',
      '--replaygain=track',
      `--input-ipc-server=${this.pipePath}`,
    ];

    if (wid) {
      args.push(`--wid=${wid}`);
    }

    this.proc = spawn(this.mpvBinary, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    this.proc.on('exit', (code) => {
      this.proc = null;
      this.socket?.destroy();
      this.socket = null;
      this.emit('exit', code);
    });

    await this.connectPipeWithRetry(15);
    await this.observeProperties();
  }

  private async connectPipeWithRetry(retries: number): Promise<void> {
    for (let i = 0; i < retries; i++) {
      try {
        await new Promise<void>((resolve, reject) => {
          const sock = net.createConnection(this.pipePath, () => {
            this.socket = sock;
            sock.on('data', (chunk) => this.handleSocketData(chunk.toString('utf8')));
            sock.on('error', (err) => this.emit('error', err));
            resolve();
          });
          sock.on('error', reject);
        });
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 120));
      }
    }
    throw new Error('Timed out connecting to libmpv/mpv JSON IPC pipe.');
  }

  private handleSocketData(chunk: string): void {
    this.buffer += chunk;
    const lines = this.buffer.split('\n');
    this.buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.event === 'property-change') {
          this.emit('property', msg.name, msg.data);
        } else if (msg.event === 'end-file') {
          this.emit('end-file', msg.reason);
        } else if (msg.event === 'file-loaded') {
          this.emit('file-loaded');
        }
      } catch {
        // Ignore partial JSON frames
      }
    }
  }

  private async observeProperties(): Promise<void> {
    const props = ['time-pos', 'duration', 'pause', 'volume', 'speed', 'aid', 'sid', 'eof-reached'];
    props.forEach((prop, idx) => {
      this.sendCommand(['observe_property', idx + 1, prop]);
    });
  }

  public sendCommand(command: (string | number | boolean)[]): void {
    if (!this.socket || this.socket.destroyed) return;
    const payload = JSON.stringify({ command, request_id: this.requestId++ });
    this.socket.write(payload + '\n');
  }

  public loadFile(filePath: string, startSeconds = 0): void {
    const resolved = path.resolve(filePath);
    if (startSeconds > 0) {
      this.sendCommand(['loadfile', resolved, 'replace', `start=${startSeconds}`]);
    } else {
      this.sendCommand(['loadfile', resolved, 'replace']);
    }
  }

  public setPaused(paused: boolean): void {
    this.sendCommand(['set_property', 'pause', paused]);
  }

  public seek(seconds: number, mode: 'absolute' | 'relative' = 'absolute'): void {
    this.sendCommand(['seek', seconds, mode]);
  }

  public frameStep(forward = true): void {
    this.sendCommand([forward ? 'frame-step' : 'frame-back-step']);
  }

  public setVolume(percent: number): void {
    this.sendCommand(['set_property', 'volume', Math.max(0, Math.min(150, percent))]);
  }

  public setMute(muted: boolean): void {
    this.sendCommand(['set_property', 'mute', muted]);
  }

  public setSpeed(rate: number): void {
    this.sendCommand(['set_property', 'speed', rate]);
  }

  public setAudioTrack(trackId: number): void {
    this.sendCommand(['set_property', 'aid', trackId + 1]);
  }

  public setSubtitleTrack(trackId: number | 'no'): void {
    this.sendCommand(['set_property', 'sid', trackId === 'no' ? 'no' : trackId + 1]);
  }

  public addExternalSubtitle(subPath: string): void {
    this.sendCommand(['sub-add', path.resolve(subPath), 'select']);
  }

  public setSubtitleDelay(seconds: number): void {
    this.sendCommand(['set_property', 'sub-delay', seconds]);
  }

  public setAspectRatio(ratio: string): void {
    this.sendCommand(['set_property', 'video-aspect-override', ratio === 'auto' ? '-1' : ratio]);
  }

  public captureScreenshot(outputFilePath: string): void {
    this.sendCommand(['screenshot-to-file', path.resolve(outputFilePath), 'subtitles']);
  }

  public applyEqualizer(settings: AudioSettings): void {
    if (!settings.eqEnabled) {
      this.sendCommand(['set_property', 'af', '']);
      return;
    }
    const filters: string[] = [];
    if (settings.preamp !== 0) {
      filters.push(`volume=${settings.preamp}dB`);
    }
    if (settings.normalization) {
      filters.push('loudnorm=I=-14:TP=-1.5:LRA=11');
    }
    EQ_FREQUENCIES.forEach((freq, idx) => {
      const gain = settings.bands[idx] ?? 0;
      if (Math.abs(gain) > 0.05) {
        filters.push(`equalizer=f=${freq}:t=q:w=1.4:g=${gain.toFixed(1)}`);
      }
    });
    this.sendCommand(['set_property', 'af', filters.join(',')]);
  }

  public dispose(): void {
    if (this.socket && !this.socket.destroyed) {
      this.sendCommand(['quit']);
      this.socket.destroy();
    }
    if (this.proc && !this.proc.killed) {
      this.proc.kill('SIGTERM');
    }
    this.proc = null;
    this.socket = null;
  }
}
