// player.js — pemutar: antrean, acak, ulangi, Media Session, layar "Sedang diputar", dan lirik.
import { get } from './api.js';
import { openAddToPlaylist } from './modals.js';
import { popOverlayUI, pushOverlay } from './overlay.js';
import { currentPath, navigate } from './router.js';
import { readJSON, state, userKey, writeJSON } from './store.js';
import { $, $$, esc, fmtTime, iconStr, safeImg, toast } from './ui.js';

const el = (id) => document.getElementById(id);
const audio = el('audio');

let queue = [];
let index = -1;
let current = null;
let playing = false;
let shuffle = localStorage.getItem('deck:shuffle') === '1';
let repeat = localStorage.getItem('deck:repeat') || 'off'; // off | all | one
let bag = [];
let history = [];
let failStreak = 0;
let token = 0;
const listeners = new Set();
export const onPlayerChange = (fn) => listeners.add(fn);
const notify = () => listeners.forEach((fn) => fn(current, playing));

export const getCurrent = () => current;
export const isPlaying = () => playing;
export const getQueue = () => queue;

// ---------------------------------------------------------------- riwayat putar
const RECENT_MAX = 24;
export const loadRecent = () => readJSON(userKey('recent'), []);
function recordRecent(track) {
  const list = loadRecent().filter((t) => t.id !== track.id);
  list.unshift({ id: track.id, title: track.title, artist: track.artist, duration: track.duration, thumbnail: track.thumbnail });
  writeJSON(userKey('recent'), list.slice(0, RECENT_MAX));
}

// ---------------------------------------------------------------- UI sync
const PLAY_BUTTONS = ['playBtn', 'miniPlay', 'npbPlay'];
function setPlayIcon(kind) { // 'play' | 'pause' | 'spinner'
  PLAY_BUTTONS.forEach((id) => {
    const b = el(id);
    b.innerHTML = iconStr(kind);
    b.setAttribute('aria-label', kind === 'pause' ? 'Jeda' : kind === 'spinner' ? 'Memuat' : 'Putar');
  });
  document.body.dataset.playing = kind === 'pause' ? '1' : '0';
}

function syncMeta() {
  if (!current) return;
  const art = safeImg(current.thumbnail);
  el('transport').hidden = false;
  document.body.classList.add('has-player');
  el('npTitle').textContent = current.title;
  el('npArtist').textContent = current.artist || '';
  el('npArt').src = art;
  el('npbArt').src = art;
  el('npBg').style.backgroundImage = art ? `url("${art}")` : 'none';
  el('npbTitle').textContent = current.title;
  el('npbArtist').textContent = current.artist || '';
  document.title = `${current.title} · Deck`;
  if (el('np').classList.contains('np--queue')) renderQueue();
}

function syncModes() {
  ['shuffleBtn', 'npbShuffle'].forEach((id) => { el(id).classList.toggle('ctrl--active', shuffle); el(id).setAttribute('aria-pressed', String(shuffle)); });
  ['repeatBtn', 'npbRepeat'].forEach((id) => {
    const b = el(id);
    b.innerHTML = iconStr(repeat === 'one' ? 'repeatOne' : 'repeat');
    b.classList.toggle('ctrl--active', repeat !== 'off');
    b.setAttribute('aria-label', repeat === 'off' ? 'Ulangi: mati' : repeat === 'all' ? 'Ulangi semua' : 'Ulangi satu lagu');
  });
}

export function highlightPlaying() {
  $$('[data-vid]').forEach((n) => {
    const on = current && n.dataset.vid === current.id;
    n.classList.toggle('track--playing', !!on);
    if (on) n.setAttribute('aria-current', 'true'); else n.removeAttribute('aria-current');
  });
}

// ---------------------------------------------------------------- pemutaran
function requireAccess() {
  if (state.user || state.config.guestPlayback) return true;
  toast('Masuk dulu untuk memutar lagu.');
  navigate(`/login?next=${encodeURIComponent(currentPath())}`);
  return false;
}

export async function playTrack(track, list) {
  if (!requireAccess()) return;
  if (list) {
    queue = list;
    index = Math.max(0, list.findIndex((t) => t.id === track.id));
    bag = []; history = [];
  } else {
    const i = queue.findIndex((t) => t.id === track.id);
    if (i >= 0) index = i;
  }
  current = track;
  await load(track);
}

export function playList(tracks, { shuffle: shuf = false, startId } = {}) {
  if (!tracks.length) return;
  setShuffle(shuf);
  const start = startId ? tracks.find((t) => t.id === startId) : shuf ? tracks[Math.floor(Math.random() * tracks.length)] : tracks[0];
  return playTrack(start || tracks[0], tracks);
}

async function load(track) {
  const mine = ++token;
  syncMeta();
  setPlayIcon('spinner');
  highlightPlaying();
  try {
    const src = `/api/audio/${encodeURIComponent(track.id)}`;
    try {
      audio.src = src;
      await audio.play();
    } catch (first) {
      if (mine !== token) return; // pengguna sudah ganti lagu
      audio.src = `${src}?r=${Date.now()}`; // coba sekali lagi (server me-resolve ulang)
      await audio.play();
    }
    if (mine !== token) return;
    failStreak = 0;
    playing = true;
    setPlayIcon('pause');
    recordRecent(track);
    updateMediaSession(track);
    notify();
  } catch (err) {
    if (mine !== token) return;
    playing = false;
    setPlayIcon('play');
    notify();
    if (++failStreak <= 3 && queue.length > 1) { toast('Lagu ini tidak bisa diputar, lanjut ke berikutnya…', { type: 'error' }); setTimeout(() => { if (mine === token) next(true); }, 1000); }
    else toast('Lagu ini tidak bisa diputar. Coba lagu lain.', { type: 'error' });
  }
  if (!el('lyricsPanel').hidden) fetchLyrics(track);
}

export function togglePlay() {
  if (!audio.src || !current) return;
  if (playing) { audio.pause(); playing = false; setPlayIcon('play'); }
  else { audio.play().catch(() => {}); playing = true; setPlayIcon('pause'); }
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  notify();
}

function dealBag(excludeIdx) {
  const b = queue.map((_, i) => i).filter((i) => i !== excludeIdx);
  for (let i = b.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

export function prev() {
  if (audio.currentTime > 4) { audio.currentTime = 0; return; }
  if (shuffle) {
    if (!history.length) { audio.currentTime = 0; return; }
    index = history.pop();
  } else if (index > 0) index -= 1;
  else { audio.currentTime = 0; return; }
  current = queue[index];
  load(current);
}

export async function next(auto = false) {
  if (!queue.length) return;
  if (shuffle && queue.length > 1) {
    if (!bag.length) bag = dealBag(index);
    history.push(index);
    index = bag.pop();
  } else if (index < queue.length - 1) {
    index += 1;
  } else if (repeat === 'all') {
    index = 0;
  } else {
    return autoContinue();
  }
  current = queue[index];
  await load(current);
}

// Antrean habis: lanjutkan dengan lagu acak dari genre lain, mirip autoplay di aplikasi musik pada umumnya.
const SEEDS = ['lagu pop indonesia', 'lagu viral tiktok', 'lagu galau', 'lagu indie indonesia', 'dangdut terbaru', 'city pop', 'k-pop hits',
  'pop hits', 'lofi chill', 'rock ballad', 'jazz standards', 'lagu anak band 90an', 'reggae santai', 'edm dance', 'akustik cover', 'lagu daerah'];
async function autoContinue() {
  setPlayIcon('spinner');
  try {
    const seed = SEEDS[Math.floor(Math.random() * SEEDS.length)];
    const { tracks } = await get(`/api/search?q=${encodeURIComponent(seed)}`);
    const recent = new Set(loadRecent().map((t) => t.id));
    let pool = tracks.filter((t) => t.id !== current?.id && !recent.has(t.id));
    if (!pool.length) pool = tracks.filter((t) => t.id !== current?.id);
    if (!pool.length) throw new Error('kosong');
    const pick = pool[Math.floor(Math.random() * pool.length)];
    queue = [...queue, pick]; index = queue.length - 1; current = pick;
    await load(pick);
  } catch {
    playing = false; setPlayIcon('play'); notify();
  }
}

function setShuffle(on) {
  shuffle = !!on; bag = []; history = [];
  try { localStorage.setItem('deck:shuffle', shuffle ? '1' : '0'); } catch { /* abaikan */ }
  syncModes();
}
function cycleRepeat() {
  repeat = repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off';
  try { localStorage.setItem('deck:repeat', repeat); } catch { /* abaikan */ }
  syncModes();
}

// ---------------------------------------------------------------- Media Session (layar kunci / notifikasi)
function setupMediaSession() {
  if (!('mediaSession' in navigator)) return;
  const set = (a, fn) => { try { navigator.mediaSession.setActionHandler(a, fn); } catch { /* aksi tak didukung */ } };
  set('play', () => { if (!playing) togglePlay(); });
  set('pause', () => { if (playing) togglePlay(); });
  set('previoustrack', prev);
  set('nexttrack', () => next());
  set('seekto', (d) => { if (d.seekTime != null) audio.currentTime = d.seekTime; });
}
function updateMediaSession(track) {
  if (!('mediaSession' in navigator)) return;
  const art = safeImg(track.thumbnail);
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title || 'Tanpa judul', artist: track.artist || '', album: 'Deck',
    artwork: art ? [96, 192, 384, 512].map((s) => ({ src: art, sizes: `${s}x${s}`, type: 'image/jpeg' })) : [],
  });
  navigator.mediaSession.playbackState = 'playing';
}

// ---------------------------------------------------------------- lirik
async function fetchLyrics(track) {
  const body = el('lyricsBody');
  body.innerHTML = '<p class="lyrics__empty">Memuat lirik…</p>';
  try {
    const data = await get(`/api/lyrics?title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist || '')}`);
    if (current?.id !== track.id) return;
    if (!data.found || !data.plainLyrics) { body.innerHTML = '<p class="lyrics__empty">Lirik belum tersedia untuk lagu ini.</p>'; return; }
    body.innerHTML = `<div class="lyrics__text">${esc(data.plainLyrics)}</div><div class="lyrics__source">Sumber: lrclib.net — akurasi tidak dijamin.</div>`;
  } catch {
    body.innerHTML = '<p class="lyrics__empty">Gagal memuat lirik. Coba lagi nanti.</p>';
  }
}
let lyricsOverlay = 0;
const isMobileView = () => window.matchMedia('(max-width: 899px)').matches;
function domCloseLyrics() { el('lyricsPanel').hidden = true; document.body.classList.remove('lyrics-open'); }
function toggleLyrics(force) {
  const panel = el('lyricsPanel');
  const open = typeof force === 'boolean' ? force : panel.hidden;
  panel.hidden = !open;
  document.body.classList.toggle('lyrics-open', open);
  if (open && current) fetchLyrics(current);
  if (!isMobileView()) return; // di desktop lirik hanya kolom samping, bukan layar penuh
  if (open && !lyricsOverlay) lyricsOverlay = pushOverlay(() => { lyricsOverlay = 0; domCloseLyrics(); });
  else if (!open && lyricsOverlay) { const id = lyricsOverlay; lyricsOverlay = 0; popOverlayUI(id); }
}

// ---------------------------------------------------------------- layar "Sedang diputar" + antrean
const np = el('np');
function renderQueue() {
  const ol = el('npQueue');
  ol.innerHTML = '';
  queue.forEach((t, i) => {
    const li = document.createElement('li');
    if (current && t.id === current.id) li.className = 'is-now';
    li.innerHTML = `<img src="${esc(safeImg(t.thumbnail))}" alt="" loading="lazy" referrerpolicy="no-referrer" /><div><b>${esc(t.title)}</b><small>${esc(t.artist || '')}</small></div>`;
    li.tabIndex = 0;
    const go = () => { index = i; playTrack(t); };
    li.addEventListener('click', go);
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    ol.appendChild(li);
  });
  ol.querySelector('.is-now')?.scrollIntoView({ block: 'center' });
}
let npOverlay = 0;
export function openNowPlaying({ queueView = false } = {}) {
  if (!current) return;
  if (!npOverlay) npOverlay = pushOverlay(() => { npOverlay = 0; domCloseNowPlaying(); }); // Back menutup layar ini
  np.classList.add('np--open');
  np.setAttribute('aria-hidden', 'false');
  np.classList.toggle('np--queue', queueView);
  el('npbQueue').classList.toggle('is-on', queueView);
  if (queueView) renderQueue();
  el('npClose').focus();
}
function domCloseNowPlaying() { np.classList.remove('np--open'); np.setAttribute('aria-hidden', 'true'); el('openNowPlaying').focus?.(); }
function closeNowPlaying() {
  domCloseNowPlaying();
  if (npOverlay) { const id = npOverlay; npOverlay = 0; popOverlayUI(id); }
}

// ---------------------------------------------------------------- init
export function initPlayer() {
  setupMediaSession();
  syncModes();
  setPlayIcon('play');

  PLAY_BUTTONS.forEach((id) => el(id).addEventListener('click', togglePlay));
  ['prevBtn', 'npbPrev'].forEach((id) => el(id).addEventListener('click', prev));
  ['nextBtn', 'npbNext'].forEach((id) => el(id).addEventListener('click', () => next()));
  ['shuffleBtn', 'npbShuffle'].forEach((id) => el(id).addEventListener('click', () => setShuffle(!shuffle)));
  ['repeatBtn', 'npbRepeat'].forEach((id) => el(id).addEventListener('click', cycleRepeat));
  ['addToPlaylistBtn', 'npAdd'].forEach((id) => el(id).addEventListener('click', () => current && openAddToPlaylist(current)));
  el('lyricsBtn').addEventListener('click', () => toggleLyrics());
  el('closeLyrics').addEventListener('click', () => toggleLyrics(false));
  el('npbLyrics').addEventListener('click', () => toggleLyrics(true));
  el('queueBtn').addEventListener('click', () => openNowPlaying({ queueView: true }));
  el('openNowPlaying').addEventListener('click', () => openNowPlaying());
  el('npClose').addEventListener('click', closeNowPlaying);
  el('npbQueue').addEventListener('click', () => {
    const on = np.classList.toggle('np--queue');
    el('npbQueue').classList.toggle('is-on', on);
    if (on) renderQueue();
  });

  const volume = el('volume');
  audio.volume = Number(localStorage.getItem('deck:volume') ?? 80) / 100;
  volume.value = String(Math.round(audio.volume * 100));
  volume.addEventListener('input', () => {
    audio.volume = volume.value / 100;
    try { localStorage.setItem('deck:volume', volume.value); } catch { /* abaikan */ }
  });

  const seeks = [el('seek'), el('npbSeek')];
  seeks.forEach((s) => s.addEventListener('input', () => { if (audio.duration) audio.currentTime = (s.value / 100) * audio.duration; }));
  audio.addEventListener('timeupdate', () => {
    if (!audio.duration) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    seeks.forEach((s) => { s.value = pct; s.style.setProperty('--p', `${pct}%`); });
    el('miniProgress').firstElementChild.style.width = `${pct}%`;
    el('curTime').textContent = el('npbCur').textContent = fmtTime(audio.currentTime);
    el('durTime').textContent = el('npbDur').textContent = fmtTime(audio.duration);
    if ('mediaSession' in navigator && navigator.mediaSession.setPositionState) {
      try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: audio.currentTime, playbackRate: audio.playbackRate }); } catch { /* abaikan */ }
    }
  });
  audio.addEventListener('ended', () => {
    if (repeat === 'one') { audio.currentTime = 0; audio.play().catch(() => {}); return; }
    next(true);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && np.classList.contains('np--open') && !document.body.classList.contains('has-modal')) { closeNowPlaying(); return; }
    if (e.code !== 'Space' || document.body.classList.contains('has-modal')) return;
    const t = e.target;
    if (t.closest?.('input,textarea,select,button,a,[contenteditable]')) return;
    if (!current) return;
    e.preventDefault(); togglePlay();
  });

  // Tandai baris lagu yang sedang diputar setiap kali isi halaman berubah.
  let raf = 0;
  new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(highlightPlaying); })
    .observe(el('main'), { childList: true, subtree: true });
}
