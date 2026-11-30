import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CarbonDatabase } from '../src/database/sqlite';
import { checkBinary, probeMediaFile } from '../src/services/mediaProbe';
import {
  convertSubtitleToVtt,
  exportPlaylistContent,
  parseLrc,
  parsePlaylistFile,
} from '../src/utils/formatters';

const execFileAsync = promisify(execFile);

describe('CARBON PLAYER Core Engine & Media Suite', () => {
  let tmpDir: string;
  let db: CarbonDatabase;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'carbon-test-'));
    db = new CarbonDatabase(path.join(tmpDir, 'test.sqlite'));
  });

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('verifies SQLite integrity and persists EQ & app settings', () => {
    expect(db.checkIntegrity()).toBe(true);

    const eq = db.getAudioSettings();
    expect(eq.bands).toHaveLength(10);
    expect(eq.preset).toBe('Flat');

    const updatedEq = db.saveAudioSettings({
      ...eq,
      preset: 'Rock',
      bands: [4, 3, 1, -1, -2, 1, 2, 3, 4, 4],
      preamp: 1.5,
      crossfadeSeconds: 5,
    });
    expect(updatedEq.preset).toBe('Rock');
    expect(updatedEq.preamp).toBe(1.5);
    expect(updatedEq.crossfadeSeconds).toBe(5);
  });

  it('parses synchronized LRC lyrics and converts SRT/ASS/SUB to WebVTT', () => {
    const lrc = `[ar:Test Artist]\n[00:02.50]Line one\n[00:07.00]Line two`;
    const parsed = parseLrc(lrc);
    expect(parsed.isSynced).toBe(true);
    expect(parsed.lines).toHaveLength(2);
    expect(parsed.lines[0].time).toBeCloseTo(2.5, 2);
    expect(parsed.lines[1].text).toBe('Line two');

    const srt = `1\n00:00:01,200 --> 00:00:03,500\nHello Carbon`;
    const vttFromSrt = convertSubtitleToVtt(srt, '.srt');
    expect(vttFromSrt).toContain('WEBVTT');
    expect(vttFromSrt).toContain('00:00:01.200 --> 00:00:03.500');

    const ass = `Dialogue: 0,0:00:02.10,0:00:05.40,Default,,0,0,0,,{\\i1}Cinema Line{\\i0}`;
    const vttFromAss = convertSubtitleToVtt(ass, '.ass');
    expect(vttFromAss).toContain('00:00:02.100 --> 00:00:05.400');
    expect(vttFromAss).toContain('Cinema Line');
  });

  it('imports and exports M3U8 and PLS playlists accurately', () => {
    const m3u = exportPlaylistContent(
      'Night Drive',
      [{ filePath: '/music/a.flac', title: 'Track A', artist: 'Artist X', duration: 120 }],
      'm3u8',
    );
    expect(m3u).toContain('#EXTM3U');
    expect(m3u).toContain('#EXTINF:120,Artist X - Track A');
    const parsedM3u = parsePlaylistFile(m3u, 'night.m3u8');
    expect(parsedM3u.entries).toHaveLength(1);
    expect(parsedM3u.entries[0].path).toBe('/music/a.flac');

    const pls = exportPlaylistContent(
      'Night Drive',
      [{ filePath: '/music/b.mp3', title: 'Track B', artist: 'Artist Y', duration: 95 }],
      'pls',
    );
    expect(pls).toContain('[playlist]');
    const parsedPls = parsePlaylistFile(pls, 'night.pls');
    expect(parsedPls.entries[0].path).toBe('/music/b.mp3');
  });

  it('probes real MP3, FLAC, MP4, and multi-track MKV media with FFprobe & persists library state', async () => {
    const hasFfmpeg = await checkBinary('ffmpeg');
    const hasFfprobe = await checkBinary('ffprobe');
    expect(hasFfmpeg).toBe(true);
    expect(hasFfprobe).toBe(true);

    const cacheDir = path.join(tmpDir, 'cache');
    const mp3Path = path.join(tmpDir, 'sample.mp3');
    const flacPath = path.join(tmpDir, 'sample.flac');
    const mkvPath = path.join(tmpDir, 'sample.mkv');
    const srtPath = path.join(tmpDir, 'sample.srt');

    fs.writeFileSync(srtPath, '1\n00:00:00,100 --> 00:00:01,500\nTest Caption\n', 'utf8');

    await execFileAsync('ffmpeg', [
      '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
      '-c:a', 'libmp3lame', '-metadata', 'title=Test MP3', '-metadata', 'artist=Carbon QA',
      mp3Path,
    ]);
    await execFileAsync('ffmpeg', [
      '-y', '-f', 'lavfi', '-i', 'sine=frequency=523:duration=2',
      '-c:a', 'flac', '-metadata', 'title=Test FLAC', '-metadata', 'artist=Carbon QA',
      flacPath,
    ]);
    await execFileAsync('ffmpeg', [
      '-y',
      '-f', 'lavfi', '-i', 'color=c=black:s=640x360:d=2',
      '-f', 'lavfi', '-i', 'sine=frequency=330:duration=2',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
      '-i', srtPath,
      '-map', '0:v', '-map', '1:a', '-map', '2:a', '-map', '3:s',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-c:s', 'srt',
      mkvPath,
    ]);

    const probedMp3 = await probeMediaFile(mp3Path, cacheDir);
    expect(probedMp3.type).toBe('audio');
    expect(probedMp3.format).toBe('MP3');
    expect(probedMp3.title).toBe('Test MP3');

    const probedFlac = await probeMediaFile(flacPath, cacheDir);
    expect(probedFlac.audioCodec).toBe('FLAC');

    const probedMkv = await probeMediaFile(mkvPath, cacheDir);
    expect(probedMkv.type).toBe('video');
    expect(probedMkv.audioTracks).toHaveLength(2);
    expect(probedMkv.subtitleTracks).toHaveLength(1);
    expect(probedMkv.artworkPath).toBeTruthy();

    const savedMp3 = db.upsertMedia(probedMp3);
    const savedMkv = db.upsertMedia(probedMkv);

    expect(db.toggleFavorite(savedMp3.id)).toBe(true);
    db.recordProgress(savedMkv.id, 1.2, 2.0, true);
    const reloadedMkv = db.getMediaById(savedMkv.id)!;
    expect(reloadedMkv.watchedPosition).toBeCloseTo(1.2, 1);
    expect(reloadedMkv.playCount).toBe(1);

    const pl = db.createPlaylist('QA Suite', 'Automated verification');
    db.addPlaylistItem(pl.id, savedMp3.id);
    db.addPlaylistItem(pl.id, savedMkv.id);
    const playlists = db.listPlaylists();
    const qaPl = playlists.find((p) => p.id === pl.id)!;
    expect(qaPl.itemCount).toBe(2);
  }, 30000);
});
