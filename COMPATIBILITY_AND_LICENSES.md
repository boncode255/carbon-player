# CARBON PLAYER — Format Compatibility & Third-Party Licensing

## 1. Multimedia Engine Architecture

CARBON PLAYER operates with two complementary runtime engines:

1. **Web + Server FFmpeg/FFprobe Engine (Active in Web & Preview Runtime)**:
   - Uses `ffprobe` for stream/codec inspection, cover art extraction, and thumbnail generation.
   - Serves browser-native formats (`MP3`, `FLAC`, `WAV`, `OGG`, `OPUS`, `M4A`, `AAC`, `MP4`, `WebM`) with HTTP 206 byte-range seeking.
   - Transcodes non-browser containers (`MKV`, `AVI`, `MOV`, `WMV`, `FLV`, `TS`, `AC3`, `DTS`, `ALAC`, `WMA`) and alternate audio tracks on the fly via `ffmpeg`.
   - Processes audio through a Web Audio API 10-band `BiquadFilterNode` EQ, preamp, dynamics compressor, and `AnalyserNode`.

2. **Windows Desktop `libmpv` / `mpv` Engine (`electron/main/mpvController.ts`)**:
   - Connects over Windows named pipes (`\\.\pipe\carbon-mpv-ipc-*`) using JSON IPC for hardware-accelerated native decoding (`D3D11VA` / `DXVA2`), native Matroska/HEVC/AV1/DTS/AC3/APE/WMA playback, `af=equalizer=...` filtering, and gapless playback.

## 2. Known Environment Boundaries

- In browser/container environments without Windows Electron binaries, `electron-builder` cannot produce signed Windows `.exe` installers directly; run `npm run dist:win` on a Windows 10/11 x64 host with `mpv.exe`, `ffmpeg.exe`, and `ffprobe.exe` placed under `resources/binaries/win-x64/`.
- Encrypted/DRM-protected media files are gracefully flagged as unplayable rather than bypassed.

## 3. Third-Party Licenses

- **FFmpeg / FFprobe**: Licensed under LGPL v2.1+ or GPL v2+ depending on build configuration. Bundled binaries must include corresponding license notices and source offer disclosures.
- **mpv / libmpv**: Licensed under GPL v2+ / LGPL v2.1+.
- **SQLite**: Public Domain.
- **React, Lucide Icons, Tailwind CSS, Vite**: MIT License.
