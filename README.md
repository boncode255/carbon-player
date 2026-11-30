# CARBON PLAYER

**Your Music. Your Movies. Your World.**

CARBON PLAYER is a desktop audio and video player built with Electron and Vite. It provides a dark, native-feeling interface, an in-app playlist, drag-and-drop playback, seek and volume controls, speed selection, fullscreen, keyboard shortcuts, and Windows NSIS/portable packaging.

## Features

- Open one or many audio/video files
- Drag and drop files into the player
- MP3, WAV, FLAC, AAC, OGG, M4A, OPUS
- MP4, M4V, MOV, WebM, MKV, AVI (format support depends on the Electron/Chromium codec build)
- Playlist with previous, next, and automatic next-track playback
- Seek bar, volume, playback speed, and fullscreen
- Native `File > Open media` menu and keyboard shortcuts
- Windows NSIS installer and portable executable output

## Requirements

- Windows 10/11 recommended
- Node.js 20 or newer
- npm

## Run locally

```bash
npm install
npm run dev
```

For a normal packaged-style local launch:

```bash
npm start
```

## Build the Windows app

```bash
npm run dist:win
```

Installers and executables are written to the `release/` directory.

## Tests

```bash
npm test
```

## Supported media

CARBON PLAYER uses Electron's Chromium HTML media element. Widely supported formats such as MP3, AAC, MP4, and WebM work directly. Proprietary or uncommon codecs may require system support or additional playback components. The repository does not bundle copyrighted media or third-party binary executables.

## License

MIT. See [LICENSE](LICENSE).
