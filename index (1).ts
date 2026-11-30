import { contextBridge, ipcRenderer } from 'electron';
import type { AudioSettings } from '../../src/types/media';

contextBridge.exposeInMainWorld('carbonDesktop', {
  platform: process.platform,
  selectMediaFolder: (mediaType: 'music' | 'video' | 'mixed') =>
    ipcRenderer.invoke('dialog:select-folder', mediaType),
  selectMediaFiles: () => ipcRenderer.invoke('dialog:select-files'),
  selectSubtitleFile: () => ipcRenderer.invoke('dialog:select-subtitle'),
  mpvPlay: (filePath: string, startSeconds = 0) =>
    ipcRenderer.invoke('mpv:play', filePath, startSeconds),
  mpvPause: (paused: boolean) => ipcRenderer.invoke('mpv:pause', paused),
  mpvSeek: (seconds: number) => ipcRenderer.invoke('mpv:seek', seconds),
  mpvSetVolume: (volume: number) => ipcRenderer.invoke('mpv:volume', volume),
  mpvSetSpeed: (speed: number) => ipcRenderer.invoke('mpv:speed', speed),
  mpvSetAudioTrack: (index: number) => ipcRenderer.invoke('mpv:audio-track', index),
  mpvSetSubtitleTrack: (index: number | 'no') => ipcRenderer.invoke('mpv:subtitle-track', index),
  mpvSetSubtitleDelay: (delay: number) => ipcRenderer.invoke('mpv:subtitle-delay', delay),
  mpvApplyEq: (settings: AudioSettings) => ipcRenderer.invoke('mpv:apply-eq', settings),
  mpvScreenshot: (outPath: string) => ipcRenderer.invoke('mpv:screenshot', outPath),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggle-fullscreen'),
  onMpvProperty: (cb: (name: string, value: unknown) => void) => {
    const listener = (_evt: unknown, name: string, value: unknown) => cb(name, value);
    ipcRenderer.on('mpv:property', listener);
    return () => ipcRenderer.removeListener('mpv:property', listener);
  },
});
