# CARBON PLAYER

**Your Music. Your Movies. Your World.**

CARBON PLAYER is a dark-themed audio and video multimedia player designed for local libraries, lossless music playback, multi-track cinema viewing, synchronized lyrics, and 10-band parametric audio equalization.

## Key Capabilities

- **Broad Audio & Video Support**: Indexes and plays MP3, FLAC, WAV, OGG, OPUS, M4A, AAC, MP4, MKV, WebM, MOV, AVI, WMV, TS, and additional FFmpeg/libmpv-supported formats.
- **Audio Engine & 10-Band Equalizer**: Real-time 10-band EQ (`31Hz`–`16KHz`) with Preamp, 10 presets (`Flat`, `Rock`, `Pop`, `Jazz`, `Classical`, `Electronic`, `Bass Boost`, `Treble Boost`, `Vocal`, `Custom`), loudness normalization, crossfade, gapless transitions, and live FFT spectrum visualization.
- **Cinema Video Player**: Windowed, Borderless Theater, and Fullscreen playback; `0.25x`–`2x` speed control; frame stepping; multi-audio track switching; embedded & external subtitle support (`.srt`, `.ass`, `.ssa`, `.sub`, `.vtt`) with delay/size/color customization; aspect ratio & zoom/crop controls; Picture-in-Picture; frame screenshot capture; and automatic resume-from-position.
- **Synchronized Lyrics & Media Inspector**: `.lrc` time-synced highlighting, click-to-seek, auto-scroll with manual scroll override, inline lyrics editor, and FFprobe stream specs.
- **SQLite Library & Playlists**: Persistent local indexing via SQLite, smart playlists (`Recently Played`, `Recently Added`, `Most Played`, `Favorites`, `Never Played`), custom playlists with reordering, and `M3U` / `M3U8` / `PLS` import & export.
- **Windows Desktop Architecture**: Includes Electron main/preload/IPC architecture (`electron/`), `libmpv` JSON IPC controller (`electron/main/mpvController.ts`), and `electron-builder.yml` for Windows 10/11 x64 NSIS and Portable builds.

## Running Locally (Web + FFmpeg Runtime)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Running Tests

```bash
npm test
npm run lint
npm run build
```

## Building the Windows x64 Installer & Portable Executable

To build `CARBON-PLAYER-Setup.exe` and `CARBON-PLAYER-Portable.exe` on a Windows 10/11 x64 build machine:

1. Install desktop packaging dependencies on the Windows build host:
   ```bash
   npm install --save-dev electron electron-builder concurrently
   ```
2. Place `mpv.exe`, `ffmpeg.exe`, `ffprobe.exe`, and `resources/icons/carbon-player.ico` into `resources/binaries/win-x64/`.
3. Build the Windows distributables:
   ```bash
   npm run dist:win
   ```

Artifacts will be generated inside `release/`.
