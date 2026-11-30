import './styles.css';

const app = document.querySelector('#app');
app.innerHTML = `
  <aside class="sidebar">
    <div class="brand"><span class="brand-mark"></span><div><strong>CARBON</strong><small>PLAYER</small></div></div>
    <button class="open-button" id="openMedia">＋ <span>Open media</span></button>
    <nav><button class="nav active">Library</button></nav>
    <div class="playlist-head"><span>Playlist</span><button id="clearPlaylist" title="Clear playlist">Clear</button></div>
    <div id="playlist" class="playlist"></div>
  </aside>
  <main class="stage">
    <header class="topbar"><span id="nowPlaying">No media selected</span><button id="fullscreen" title="Fullscreen">⛶</button></header>
    <section class="player-shell">
      <div id="emptyState" class="empty">
        <div class="orb"><span>▶</span></div>
        <h1>Your Music. Your Movies. Your World.</h1>
        <p>Drop a media file here or open one to begin</p>
        <button id="emptyOpen" class="primary">Choose media</button>
      </div>
      <video id="video" playsinline></video>
      <audio id="audio"></audio>
      <div id="audioArt" class="audio-art"><div class="record"></div></div>
    </section>
    <section class="controls">
      <input id="progress" class="progress" type="range" min="0" max="1000" value="0" aria-label="Seek" />
      <div class="control-row">
        <div class="time"><span id="current">0:00</span><span>/</span><span id="duration">0:00</span></div>
        <div class="transport">
          <button id="previous" title="Previous">↤</button>
          <button id="play" class="play" title="Play">▶</button>
          <button id="next" title="Next">↦</button>
        </div>
        <div class="options">
          <select id="speed" title="Playback speed" aria-label="Playback speed"><option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select>
          <input id="volume" type="range" min="0" max="1" step="0.05" value="0.8" aria-label="Volume" />
        </div>
      </div>
    </section>
  </main>`;

const video = document.querySelector('#video');
const audio = document.querySelector('#audio');
const empty = document.querySelector('#emptyState');
const audioArt = document.querySelector('#audioArt');
const playlistEl = document.querySelector('#playlist');
const progress = document.querySelector('#progress');
const volume = document.querySelector('#volume');
const playButton = document.querySelector('#play');
let playlist = [];
let currentIndex = -1;

const isVideo = (path) => /\.(mp4|m4v|mov|webm|mkv|avi)$/i.test(path);
const nameFromPath = (path) => path.split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
const formatTime = (seconds) => {
  if (!Number.isFinite(seconds)) return '0:00';
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = Math.floor(seconds % 60);
  return h ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `${m}:${String(s).padStart(2,'0')}`;
};

function activeMedia() { return isVideo(playlist[currentIndex]?.path || '') ? video : audio; }

function renderPlaylist() {
  playlistEl.innerHTML = playlist.map((item, index) => `
    <button class="track ${index === currentIndex ? 'active' : ''}" data-index="${index}" title="${item.name}">
      <span class="track-icon">${isVideo(item.path) ? '▰' : '♪'}</span><span>${item.name}</span>
    </button>`).join('');
}

function loadMedia(index) {
  if (index < 0 || index >= playlist.length) return;
  currentIndex = index;
  const item = playlist[index];
  const url = window.carbon.pathToUrl(item.path);
  video.pause(); audio.pause();
  video.classList.remove('show'); audioArt.classList.remove('show');
  empty.classList.add('hidden');

  if (isVideo(item.path)) {
    audio.removeAttribute('src'); audio.load();
    video.src = url; video.load(); video.classList.add('show');
  } else {
    video.removeAttribute('src'); video.load();
    audio.src = url; audio.load(); audioArt.classList.add('show');
  }
  document.querySelector('#nowPlaying').textContent = item.name;
  document.title = `${item.name} — CARBON PLAYER`;
  renderPlaylist();
  const media = activeMedia();
  media.volume = Number(volume.value); media.playbackRate = Number(document.querySelector('#speed').value);
  media.play().catch(() => {});
}

function addPaths(paths) {
  if (!paths?.length) return;
  const start = playlist.length;
  playlist = [...playlist, ...paths.map(path => ({ path, name: nameFromPath(path) }))];
  renderPlaylist();
  if (currentIndex === -1) loadMedia(start);
}

async function openMedia() { const paths = await window.carbon.openMedia(); }

document.querySelector('#openMedia').addEventListener('click', openMedia);
document.querySelector('#emptyOpen').addEventListener('click', openMedia);
document.querySelector('#clearPlaylist').addEventListener('click', () => {
  playlist = []; currentIndex = -1;
  video.pause(); audio.pause(); video.removeAttribute('src'); audio.removeAttribute('src');
  video.classList.remove('show'); audioArt.classList.remove('show'); empty.classList.remove('hidden');
  document.querySelector('#nowPlaying').textContent = 'No media selected'; document.title = 'CARBON PLAYER'; renderPlaylist();
});
playlistEl.addEventListener('click', (event) => {
  const track = event.target.closest('.track'); if (track) loadMedia(Number(track.dataset.index));
});

function togglePlay() { const media = activeMedia(); if (currentIndex === -1) return openMedia(); if (media.paused) media.play(); else media.pause(); }
playButton.addEventListener('click', togglePlay);
document.querySelector('#previous').addEventListener('click', () => { if (currentIndex > 0) loadMedia(currentIndex - 1); });
document.querySelector('#next').addEventListener('click', () => { if (playlist.length) loadMedia((currentIndex + 1) % playlist.length); });
progress.addEventListener('input', () => { const media = activeMedia(); if (Number.isFinite(media.duration)) media.currentTime = media.duration * Number(progress.value) / 1000; });
volume.addEventListener('input', () => { video.volume = Number(volume.value); audio.volume = Number(volume.value); });
document.querySelector('#speed').addEventListener('change', (event) => { video.playbackRate = Number(event.target.value); audio.playbackRate = Number(event.target.value); });
document.querySelector('#fullscreen').addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen() : document.querySelector('.stage').requestFullscreen());

for (const media of [video, audio]) {
  media.addEventListener('timeupdate', () => {
    if (activeMedia() !== media) return;
    progress.value = media.duration ? String(Math.round(media.currentTime / media.duration * 1000)) : '0';
    document.querySelector('#current').textContent = formatTime(media.currentTime);
    document.querySelector('#duration').textContent = formatTime(media.duration);
  });
  media.addEventListener('play', () => { if (activeMedia() === media) playButton.textContent = 'Ⅱ'; });
  media.addEventListener('pause', () => { if (activeMedia() === media) playButton.textContent = '▶'; });
  media.addEventListener('ended', () => { if (playlist.length > 1) loadMedia((currentIndex + 1) % playlist.length); });
}

document.addEventListener('keydown', (event) => {
  if (event.code === 'Space' && event.target.tagName !== 'INPUT') { event.preventDefault(); togglePlay(); }
});

window.addEventListener('dragover', (event) => { event.preventDefault(); app.classList.add('dragging'); });
window.addEventListener('dragleave', () => app.classList.remove('dragging'));
window.addEventListener('drop', (event) => {
  event.preventPreventDefault?.();
  event.preventDefault(); app.classList.remove('dragging');
  const paths = [...event.dataTransfer.files].map(window.carbon.fileToUrl).map((url) => decodeURIComponent(new URL(url).pathname).replace(/^\//, '')).filter(Boolean);
  addPaths(paths);
});

window.carbon.onMediaOpen(addPaths);
window.carbon.onMediaCommand((command) => { if (command === 'toggle') togglePlay(); if (command === 'next') document.querySelector('#next').click(); });
window.carbon.onMediaSeek((seconds) => { const media = activeMedia(); if (Number.isFinite(media.duration)) media.currentTime = Math.max(0, Math.min(media.duration, media.currentTime + seconds)); });
