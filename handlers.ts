import path from 'node:path';
import { BrowserWindow, dialog, ipcMain } from 'electron';
import type { AudioSettings } from '../../src/types/media';
import {
  SUPPORTED_AUDIO_EXTENSIONS,
  SUPPORTED_SUBTITLE_EXTENSIONS,
  SUPPORTED_VIDEO_EXTENSIONS,
} from '../../src/utils/formatters';
import type { MpvController } from '../main/mpvController';

export function registerIpcHandlers(win: BrowserWindow, mpv: MpvController): void {
  mpv.on('property', (name: string, value: unknown) => {
    if (!win.isDestroyed()) {
      win.webContents.send('mpv:property', name, value);
    }
  });

  ipcMain.handle('dialog:select-folder', async (_evt, _mediaType: 'music' | 'video' | 'mixed') => {
    const res = await dialog.showOpenDialog(win, {
      properties: ['openDirectory'],
      title: 'Select Media Folder — CARBON PLAYER',
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return path.resolve(res.filePaths[0]);
  });

  ipcMain.handle('dialog:select-files', async () => {
    const extensions = [...SUPPORTED_AUDIO_EXTENSIONS, ...SUPPORTED_VIDEO_EXTENSIONS].map((e) => e.replace('.', ''));
    const res = await dialog.showOpenDialog(win, {
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Supported Media', extensions }],
    });
    return res.canceled ? [] : res.filePaths.map((p) => path.resolve(p));
  });

  ipcMain.handle('dialog:select-subtitle', async () => {
    const extensions = SUPPORTED_SUBTITLE_EXTENSIONS.map((e) => e.replace('.', ''));
    const res = await dialog.showOpenDialog(win, {
      properties: ['openFile'],
      filters: [{ name: 'Subtitles', extensions }],
    });
    return res.canceled || res.filePaths.length === 0 ? null : path.resolve(res.filePaths[0]);
  });

  ipcMain.handle('mpv:play', async (_evt, filePath: string, startSeconds = 0) => {
    if (typeof filePath !== 'string' || !filePath) throw new Error('Invalid file path');
    await mpv.start();
    mpv.loadFile(path.resolve(filePath), Number(startSeconds) || 0);
  });

  ipcMain.handle('mpv:pause', (_evt, paused: boolean) => mpv.setPaused(Boolean(paused)));
  ipcMain.handle('mpv:seek', (_evt, seconds: number) => mpv.seek(Number(seconds) || 0));
  ipcMain.handle('mpv:volume', (_evt, volume: number) => mpv.setVolume(Number(volume) || 0));
  ipcMain.handle('mpv:speed', (_evt, speed: number) => mpv.setSpeed(Number(speed) || 1));
  ipcMain.handle('mpv:audio-track', (_evt, idx: number) => mpv.setAudioTrack(Number(idx) || 0));
  ipcMain.handle('mpv:subtitle-track', (_evt, idx: number | 'no') => mpv.setSubtitleTrack(idx));
  ipcMain.handle('mpv:subtitle-delay', (_evt, delay: number) => mpv.setSubtitleDelay(Number(delay) || 0));
  ipcMain.handle('mpv:apply-eq', (_evt, settings: AudioSettings) => mpv.applyEqualizer(settings));
  ipcMain.handle('mpv:screenshot', (_evt, outPath: string) => mpv.captureScreenshot(path.resolve(outPath)));
  ipcMain.handle('window:toggle-fullscreen', () => {
    win.setFullScreen(!win.isFullScreen());
    return win.isFullScreen();
  });
}
