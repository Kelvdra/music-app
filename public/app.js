// app.js — vanilla JS, no build step needed.

const el = (id) => document.getElementById(id);

function toast(msg) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}
window.alert = toast;


// ---------------------------------------------------------------------
// Icons — plain inline SVG (no emoji/Unicode glyphs), so every button
// renders identically regardless of OS/browser emoji font. Each uses
// currentColor so it inherits whatever color the button's CSS sets.
// ---------------------------------------------------------------------
const ICONS = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
  loading: '<svg class="icon-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" opacity="0.25"/><path d="M21 12a9 9 0 0 0-9-9"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
};

// ---- Page containers & nav ----
const homeView = el('homeView');
const searchView = el('searchView');
const libraryView = el('libraryView');
const navButtons = document.querySelectorAll('[data-page]');

// ---- Home ----
const homeRecs = el('homeRecs');

// ---- Search page ----
const searchForm = el('searchForm');
const searchInput = el('searchInput');
const searchBrowse = el('searchBrowse');
const recentLabel = el('recentLabel');
const recentGrid = el('recentGrid');
const searchResults = el('searchResults');
const searchState = el('searchState');
const searchStateText = el('searchStateText');

// ---- Library page ----
const playlistGrid = el('playlistGrid');
const playlistNav = el('playlistNav');
const libraryBrowse = el('libraryBrowse');
const libraryDetail = el('libraryDetail');
const libraryBackBtn = el('libraryBackBtn');
const libraryDetailTitle = el('libraryDetailTitle');
const libraryDetailMeta = el('libraryDetailMeta');
const libraryResults = el('libraryResults');
const libraryState = el('libraryState');
const libraryStateText = el('libraryStateText');
const newPlaylistBtn = el('newPlaylistBtn');
const newPlaylistBtnMobile = el('newPlaylistBtnMobile');
const renamePlaylistBtn = el('renamePlaylistBtn');
const deletePlaylistBtn = el('deletePlaylistBtn');
const librarySortSelect = el('librarySortSelect');

// ---- Playlist cover ----
const libraryCoverBtn = el('libraryCoverBtn');
const libraryCoverImg = el('libraryCoverImg');
const libraryCoverPlaceholder = el('libraryCoverPlaceholder');
const coverModal = el('coverModal');
const closeCoverModalBtn = el('closeCoverModal');
const coverPickerLabel = el('coverPickerLabel');
const coverPickerGrid = el('coverPickerGrid');
const coverUrlForm = el('coverUrlForm');
const coverUrlInput = el('coverUrlInput');
const coverResetBtn = el('coverResetBtn');

// ---- Transport / playback ----
const transport = el('transport');
const npArt = el('npArt');
const npTitle = el('npTitle');
const npArtist = el('npArtist');
const platter = el('platter');
const playBtn = el('playBtn');
const prevBtn = el('prevBtn');
const nextBtn = el('nextBtn');
const seek = el('seek');
const curTime = el('curTime');
const durTime = el('durTime');
const volume = el('volume');
const audio = el('audio');
const addToPlaylistBtn = el('addToPlaylistBtn');
const shuffleBtn = el('shuffleBtn');

// ---- Lyrics ----
const lyricsPanel = el('lyricsPanel');
const lyricsBody = el('lyricsBody');
const lyricsBtn = el('lyricsBtn');
const closeLyrics = el('closeLyrics');

// ---- Add-to-playlist modal ----
const playlistModal = el('playlistModal');
const modalPlaylistList = el('modalPlaylistList');
const modalNewPlaylistForm = el('modalNewPlaylistForm');
const modalNewPlaylistName = el('modalNewPlaylistName');
const closeModal = el('closeModal');

let currentPage = 'home'; // 'home' | 'search' | 'library'
let queue = [];
let currentIndex = -1;
let isPlaying = false;
let currentTrack = null;
let playlists = [];
let activeLibraryPlaylistId = null; // playlist currently open in Koleksi detail
let trackPendingAdd = null;

// ---- Shuffle playback state ----
// `shuffleBag` holds the not-yet-played indices for the current shuffle
// cycle (queue positions), drawn in random order. When it empties, a fresh
// cycle is dealt — so it keeps reshuffling every time it "loops" instead of
// repeating the same jump pattern. `shuffleHistory` remembers where we've
// been so "Sebelumnya" can step back through the random path instead of
// just going to index-1.
let shuffle = localStorage.getItem('deckShuffle') === '1';
let shuffleBag = [];
let shuffleHistory = [];

// ---------------------------------------------------------------------
// Shared modal open/close animation helper — adds/removes a class that
// CSS transitions on (fade + scale), only toggling the `hidden`
// attribute after the closing transition finishes so it actually plays.
// ---------------------------------------------------------------------
const MODAL_TRANSITION_MS = 180;
function openModalEl(modalEl) {
  modalEl.hidden = false;
  void modalEl.offsetWidth; // force reflow so the transition runs from its start state
  modalEl.classList.add('modal--open');
}
function closeModalEl(modalEl) {
  modalEl.classList.remove('modal--open');
  window.setTimeout(() => { modalEl.hidden = true; }, MODAL_TRANSITION_MS);
}

function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

// ---------------------------------------------------------------------
// PWA: service worker registration + "Instal aplikasi" prompt
// ---------------------------------------------------------------------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.error('Gagal mendaftarkan service worker:', err);
    });
  });
}

const installAppBtn = el('installAppBtn');
let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  installAppBtn.hidden = false;
});

installAppBtn.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  installAppBtn.hidden = true;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
});

window.addEventListener('appinstalled', () => {
  installAppBtn.hidden = true;
  deferredInstallPrompt = null;
});

// ---------------------------------------------------------------------
// Per-device identity ("beda HP beda akun") — a random id stored in this
// browser's localStorage, sent with every playlist request so the backend
// keeps each device/browser's playlists separate. Not a real login system
// (clearing browser data resets it), but enough for personal multi-device use.
// ---------------------------------------------------------------------
function getClientId() {
  let id = localStorage.getItem('deckClientId');
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : `c-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    localStorage.setItem('deckClientId', id);
  }
  return id;
}
const CLIENT_ID = getClientId();

function withClient(url) {
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}client=${encodeURIComponent(CLIENT_ID)}`;
}

// ---------------------------------------------------------------------
// Recently played — powers the "Terakhir diputar" section on the Search
// page (before you type anything) and the pool auto-continue avoids
// repeating. Stored in localStorage, per device.
// ---------------------------------------------------------------------
const RECENT_KEY = 'deckRecentlyPlayed';
const RECENT_MAX = 24;

function loadRecent() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    return [];
  }
}

function recordRecentlyPlayed(track) {
  let recent = loadRecent();
  recent = recent.filter((t) => t.id !== track.id);
  recent.unshift(track);
  recent = recent.slice(0, RECENT_MAX);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
  } catch (err) {
    // localStorage full/unavailable — not critical, just skip persisting.
  }
}

function renderRecentGrid() {
  const recent = loadRecent();
  if (recent.length === 0) {
    recentLabel.hidden = true;
    recentGrid.innerHTML = '<p class="card-grid__empty">Belum ada lagu yang diputar.</p>';
    return;
  }
  recentLabel.hidden = false;
  recentGrid.innerHTML = '';
  recent.slice(0, 15).forEach((t, i) => {
    const card = makeCard(t.thumbnail, t.title, t.artist, i);
    card.addEventListener('click', () => playTrack(t, recent));
    recentGrid.appendChild(card);
  });
}

function makeCard(thumbnail, title, meta, index = 0) {
  const card = document.createElement('div');
  card.className = 'card';
  card.style.setProperty('--i', Math.min(index, 20));
  card.innerHTML = `
    <div class="card__art">${thumbnail ? `<img src="${thumbnail}" alt="" />` : ICONS.note}</div>
    <div class="card__body">
      <div class="card__title">${escapeHtml(title)}</div>
      <div class="card__meta">${escapeHtml(meta)}</div>
    </div>
  `;
  return card;
}

// ---------------------------------------------------------------------
// Search history — what you've searched for, and how often. Powers Home's
// "rekomendasi berdasarkan yang paling sering kamu cari".
// ---------------------------------------------------------------------
const SEARCH_HISTORY_KEY = 'deckSearchHistory';

function recordSearchQuery(query) {
  const norm = query.trim().toLowerCase();
  if (!norm) return;
  let hist = {};
  try { hist = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || '{}'); } catch (err) { hist = {}; }
  hist[norm] = (hist[norm] || 0) + 1;
  try { localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(hist)); } catch (err) { /* ignore */ }
}

function getTopSearchQueries(n = 4) {
  let hist = {};
  try { hist = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || '{}'); } catch (err) { hist = {}; }
  return Object.entries(hist)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([q]) => q);
}

// In-memory cache so revisiting Home in the same session doesn't re-search
// every time (search hits yt-dlp and can be slow).
const RECS_CACHE = new Map();
const RECS_TTL_MS = 30 * 60 * 1000;

async function getRecsFor(query) {
  const cached = RECS_CACHE.get(query);
  if (cached && Date.now() - cached.ts < RECS_TTL_MS) return cached.tracks;
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    const tracks = (res.ok && data.tracks) ? data.tracks.slice(0, 6) : [];
    RECS_CACHE.set(query, { tracks, ts: Date.now() });
    return tracks;
  } catch (err) {
    return [];
  }
}

const MOODS = ['Santai', 'Galau', 'Semangat', 'Fokus', 'Pesta', 'Tidur', 'Perjalanan', 'Olahraga'];
function renderMoodChips() {
  const box = el('moodChips');
  if (box.childElementCount) return;
  MOODS.forEach((m) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = m;
    b.addEventListener('click', () => {
      showPage('search');
      searchInput.value = `lagu ${m.toLowerCase()}`;
      searchForm.requestSubmit();
    });
    box.appendChild(b);
  });
}

async function renderHomeRecommendations() {
  renderMoodChips();
  const hr = new Date().getHours();
  el('greeting').textContent = hr < 11 ? 'Selamat pagi' : hr < 15 ? 'Selamat siang' : hr < 18 ? 'Selamat sore' : 'Selamat malam';
  const quick = el('homeQuick'), rec = loadRecent().slice(0, 6);
  quick.innerHTML = '';
  rec.forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'quick__tile';
    b.innerHTML = `<img src="${t.thumbnail || ''}" alt="" /><span>${escapeHtml(t.title)}</span>`;
    b.addEventListener('click', () => playTrack(t, rec));
    quick.appendChild(b);
  });
  const topQueries = getTopSearchQueries(4);
  if (topQueries.length === 0) {
    homeRecs.innerHTML = '<p class="card-grid__empty">Cari beberapa lagu dulu di halaman Cari — rekomendasi bakal muncul di sini berdasarkan yang paling sering kamu cari.</p>';
    return;
  }
  homeRecs.innerHTML = '<p class="card-grid__empty">Memuat rekomendasi…</p>';

  const results = await Promise.all(topQueries.map((q) => getRecsFor(q)));
  homeRecs.innerHTML = '';
  let any = false;

  topQueries.forEach((q, i) => {
    const tracks = results[i];
    if (!tracks || tracks.length === 0) return;
    any = true;

    const section = document.createElement('div');
    section.className = 'home-section';
    section.innerHTML = `<div class="section-label section-label--spaced">Karena kamu sering cari "${escapeHtml(q)}"</div>`;

    const grid = document.createElement('div');
    grid.className = 'card-grid';
    tracks.forEach((t, i) => {
      const card = makeCard(t.thumbnail, t.title, t.artist, i);
      card.addEventListener('click', () => playTrack(t, tracks));
      grid.appendChild(card);
    });
    section.appendChild(grid);
    homeRecs.appendChild(section);
  });

  if (!any) {
    homeRecs.innerHTML = '<p class="card-grid__empty">Belum ada rekomendasi yang bisa dimuat. Coba lagi nanti.</p>';
  }
}

// ---------------------------------------------------------------------
// Page navigation (Home / Cari / Koleksi) — drives both the desktop
// sidebar nav and the mobile bottom nav.
// ---------------------------------------------------------------------
function setActiveNav(page) {
  navButtons.forEach((btn) => {
    btn.classList.toggle('navbtn--active', btn.dataset.page === page && btn.classList.contains('navbtn'));
    btn.classList.toggle('bottom-nav__item--active', btn.dataset.page === page && btn.classList.contains('bottom-nav__item'));
  });
}

function showPage(page) {
  currentPage = page;
  homeView.hidden = page !== 'home';
  searchView.hidden = page !== 'search';
  libraryView.hidden = page !== 'library';
  setActiveNav(page);

  if (page === 'home') {
    renderHomeRecommendations();
  } else if (page === 'search') {
    searchResults.hidden = true;
    searchBrowse.hidden = false;
    searchState.hidden = true;
    renderRecentGrid();
  } else if (page === 'library') {
    libraryDetail.hidden = true;
    libraryBrowse.hidden = false;
    activeLibraryPlaylistId = null;
    renderPlaylistGrid();
  }
}

navButtons.forEach((btn) => {
  btn.addEventListener('click', () => showPage(btn.dataset.page));
});

// ---------------------------------------------------------------------
// Playlists: load, render, CRUD
// ---------------------------------------------------------------------
async function loadPlaylists() {
  try {
    const res = await fetch(withClient('/api/playlists'));
    const data = await res.json();
    playlists = data.playlists || [];
  } catch (err) {
    playlists = [];
  }
}

async function deletePlaylist(id, name) {
  if (!confirm(`Hapus playlist "${name}"? Lagu di dalamnya tidak ikut terhapus dari YouTube, cuma keluar dari playlist ini.`)) return;
  try {
    const res = await fetch(withClient(`/api/playlists/${id}`), { method: 'DELETE' });
    if (!res.ok) throw new Error('delete failed');
  } catch (err) {
    alert('Gagal menghapus playlist. Coba lagi.');
    return;
  }
  await loadPlaylists();
  renderPlaylistNav();
  if (activeLibraryPlaylistId === id) showPage('library');
  else renderPlaylistGrid();
}

function renderPlaylistNav() {
  playlistNav.innerHTML = '';
  if (playlists.length === 0) {
    playlistNav.innerHTML = '<li class="queue__empty" style="padding:6px 8px;color:var(--text-faint);font-size:12.5px;">Belum ada playlist.</li>';
    return;
  }
  playlists.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = 'playlist-item' + (p.id === activeLibraryPlaylistId ? ' playlist-item--active' : '');
    li.style.setProperty('--i', Math.min(i, 20));
    li.innerHTML = `
      <span class="playlist-item__name">${escapeHtml(p.name)}</span>
      <span class="playlist-item__actions">
        <button type="button" class="playlist-item__edit" title="Ganti nama playlist">${ICONS.edit}</button>
        <button type="button" class="playlist-item__del" title="Hapus playlist">${ICONS.trash}</button>
      </span>
    `;
    li.querySelector('.playlist-item__name').addEventListener('click', () => {
      showPage('library');
      openPlaylist(p.id);
    });
    li.querySelector('.playlist-item__edit').addEventListener('click', (e) => {
      e.stopPropagation();
      renamePlaylist(p.id, p.name);
    });
    li.querySelector('.playlist-item__del').addEventListener('click', (e) => {
      e.stopPropagation();
      deletePlaylist(p.id, p.name);
    });
    playlistNav.appendChild(li);
  });
}

function renderPlaylistGrid() {
  playlistGrid.innerHTML = '';
  if (playlists.length === 0) {
    playlistGrid.innerHTML = '<p class="card-grid__empty">Belum ada playlist. Klik "+ Playlist" untuk membuat.</p>';
    return;
  }
  playlists.forEach((p, i) => {
    const card = makeCard(effectiveCover(p), p.name, `${p.tracks.length} lagu`, i);
    card.addEventListener('click', () => openPlaylist(p.id));
    playlistGrid.appendChild(card);
  });
}

// ---------------------------------------------------------------------
// Playlist track ordering — "Baru ditambahkan" (default) or "Nama (A-Z)".
// Preference is remembered per playlist so switching playlists doesn't
// reset it.
// ---------------------------------------------------------------------
function sortKeyFor(playlistId) {
  return `deckSort_${playlistId}`;
}
function getSortMode(playlistId) {
  return localStorage.getItem(sortKeyFor(playlistId)) || 'added_desc';
}
function setSortMode(playlistId, mode) {
  try { localStorage.setItem(sortKeyFor(playlistId), mode); } catch (err) { /* ignore */ }
}
function sortTracks(tracks, mode) {
  const withIndex = tracks.map((t, i) => ({ t, i }));
  if (mode === 'name_asc') {
    withIndex.sort((a, b) => a.t.title.localeCompare(b.t.title, 'id', { sensitivity: 'base' }));
  } else {
    // added_desc: newest-added first. Tracks added before this feature
    // shipped have no addedAt — fall back to array position so they still
    // sort sensibly (later position = added more recently).
    withIndex.sort((a, b) => (b.t.addedAt ?? b.i) - (a.t.addedAt ?? a.i));
  }
  return withIndex.map((x) => x.t);
}

function openPlaylist(id) {
  const playlist = playlists.find((p) => p.id === id);
  if (!playlist) return;
  activeLibraryPlaylistId = id;
  renderPlaylistNav();

  libraryBrowse.hidden = true;
  libraryDetail.hidden = false;
  libraryDetailTitle.textContent = playlist.name;
  libraryDetailMeta.textContent = `${playlist.tracks.length} lagu`;
  libraryState.hidden = true;
  librarySortSelect.value = getSortMode(id);

  const cover = effectiveCover(playlist);
  if (cover) {
    libraryCoverImg.src = cover;
    libraryCoverImg.hidden = false;
    libraryCoverPlaceholder.hidden = true;
  } else {
    libraryCoverImg.hidden = true;
    libraryCoverImg.src = '';
    libraryCoverPlaceholder.hidden = false;
  }

  if (playlist.tracks.length === 0) {
    libraryResults.innerHTML = '';
    libraryState.hidden = false;
    libraryStateText.textContent = 'Playlist ini masih kosong. Cari lagu di halaman Cari, lalu tambahkan lewat tombol "+".';
    return;
  }
  const ordered = sortTracks(playlist.tracks, librarySortSelect.value);
  renderTracks(ordered, libraryResults, { removable: true, playlistId: id });
}

librarySortSelect.addEventListener('change', () => {
  if (!activeLibraryPlaylistId) return;
  setSortMode(activeLibraryPlaylistId, librarySortSelect.value);
  openPlaylist(activeLibraryPlaylistId);
});

async function renamePlaylist(id, oldName) {
  const name = prompt('Ganti nama playlist:', oldName);
  if (!name || !name.trim() || name.trim() === oldName) return;
  try {
    const res = await fetch(withClient(`/api/playlists/${id}`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim() }),
    });
    if (!res.ok) throw new Error('rename failed');
  } catch (err) {
    alert('Gagal mengubah nama playlist. Coba lagi.');
    return;
  }
  await loadPlaylists();
  renderPlaylistNav();
  if (activeLibraryPlaylistId === id) openPlaylist(id);
  else renderPlaylistGrid();
}

renamePlaylistBtn.addEventListener('click', () => {
  if (!activeLibraryPlaylistId) return;
  const playlist = playlists.find((p) => p.id === activeLibraryPlaylistId);
  if (playlist) renamePlaylist(playlist.id, playlist.name);
});

deletePlaylistBtn.addEventListener('click', () => {
  if (!activeLibraryPlaylistId) return;
  const playlist = playlists.find((p) => p.id === activeLibraryPlaylistId);
  if (playlist) deletePlaylist(playlist.id, playlist.name);
});

function playActivePlaylist(shuffleOn) {
  const p = playlists.find((x) => x.id === activeLibraryPlaylistId);
  if (!p || !p.tracks.length) return;
  setShuffle(shuffleOn);
  const list = sortTracks(p.tracks, librarySortSelect.value);
  const start = shuffleOn ? list[Math.floor(Math.random() * list.length)] : list[0];
  playTrack(start, list);
}
el('playAllBtn').addEventListener('click', () => playActivePlaylist(false));
el('shuffleAllBtn').addEventListener('click', () => playActivePlaylist(true));

libraryBackBtn.addEventListener('click', () => {
  libraryDetail.hidden = true;
  libraryBrowse.hidden = false;
  activeLibraryPlaylistId = null;
  renderPlaylistNav();
  renderPlaylistGrid();
});

async function createPlaylist() {
  const name = prompt('Nama playlist baru:');
  if (!name || !name.trim()) return;
  try {
    const res = await fetch(withClient('/api/playlists'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim() }),
    });
    if (!res.ok) throw new Error('create failed');
    await loadPlaylists();
    renderPlaylistNav();
    renderPlaylistGrid();
  } catch (err) {
    alert('Gagal membuat playlist. Coba lagi.');
  }
}
newPlaylistBtn.addEventListener('click', createPlaylist);
newPlaylistBtnMobile.addEventListener('click', createPlaylist);

// ---------------------------------------------------------------------
// Search page
// ---------------------------------------------------------------------
searchForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = searchInput.value.trim();
  if (!q) return;

  recordSearchQuery(q);
  searchBrowse.hidden = true;
  searchResults.hidden = false;
  searchResults.innerHTML = '';
  searchState.hidden = false;
  searchStateText.textContent = 'Mencari…';

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    const data = await res.json();

    if (!res.ok) { searchStateText.textContent = data.error || 'Pencarian gagal.'; return; }
    if (!data.tracks || data.tracks.length === 0) { searchStateText.textContent = 'Tidak ada hasil. Coba kata kunci lain.'; return; }
    searchState.hidden = true;
    renderTracks(data.tracks, searchResults, { removable: false });
  } catch (err) {
    searchStateText.textContent = 'Gagal terhubung ke server.';
  }
});

// ---------------------------------------------------------------------
// Track list rendering (shared by search results + playlist detail)
// ---------------------------------------------------------------------
function renderTracks(tracks, container, { removable, playlistId } = {}) {
  container.innerHTML = '';
  tracks.forEach((t, i) => {
    const li = document.createElement('li');
    li.className = 'track';
    li.style.setProperty('--i', Math.min(i, 20));
    li.innerHTML = `
      <span class="track__index">${i + 1}</span>
      <img class="track__art" src="${t.thumbnail || ''}" alt="" loading="lazy" />
      <div class="track__body">
        <div class="track__title">${escapeHtml(t.title)}</div>
        <div class="track__artist">${escapeHtml(t.artist)}</div>
      </div>
      <span class="track__duration">${t.duration || ''}</span>
      <button type="button" class="track__action" title="${removable ? 'Hapus dari playlist' : 'Tambah ke playlist'}">${removable ? ICONS.close : ICONS.plus}</button>
    `;
    li.addEventListener('click', (e) => {
      if (e.target.closest('.track__action')) return;
      playTrack(t, tracks);
    });
    li.querySelector('.track__action').addEventListener('click', async (e) => {
      e.stopPropagation();
      if (removable && playlistId) {
        try {
          await fetch(withClient(`/api/playlists/${playlistId}/tracks/${t.id}`), { method: 'DELETE' });
        } catch (err) {
          alert('Gagal menghapus lagu dari playlist.');
          return;
        }
        await loadPlaylists();
        openPlaylist(playlistId);
      } else {
        openAddToPlaylistModal(t);
      }
    });
    container.appendChild(li);
  });
}

// ---------------------------------------------------------------------
// Add-to-playlist modal
// ---------------------------------------------------------------------
function openAddToPlaylistModal(track) {
  trackPendingAdd = track;
  renderModalList();
  openModalEl(playlistModal);
  modalNewPlaylistName.value = '';
}
function closePlaylistModal() {
  trackPendingAdd = null;
  closeModalEl(playlistModal);
}

closeModal.addEventListener('click', closePlaylistModal);
playlistModal.addEventListener('click', (e) => { if (e.target === playlistModal) closePlaylistModal(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !playlistModal.hidden) closePlaylistModal();
});

function renderModalList() {
  modalPlaylistList.innerHTML = '';
  if (playlists.length === 0) {
    modalPlaylistList.innerHTML = '<li class="modal__empty">Belum ada playlist — buat dulu di bawah.</li>';
    return;
  }
  playlists.forEach((p) => {
    const li = document.createElement('li');
    li.textContent = `${p.name} (${p.tracks.length})`;
    li.addEventListener('click', async () => {
      if (!trackPendingAdd) return;
      try {
        await fetch(withClient(`/api/playlists/${p.id}/tracks`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ track: trackPendingAdd }),
        });
        await loadPlaylists();
        renderPlaylistNav();
      } catch (err) {
        alert('Gagal menambah lagu ke playlist. Coba lagi.');
      } finally {
        closePlaylistModal();
      }
    });
    modalPlaylistList.appendChild(li);
  });
}

modalNewPlaylistForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = modalNewPlaylistName.value.trim();
  if (!name) return;

  const submitBtn = modalNewPlaylistForm.querySelector('button[type="submit"]');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Membuat…';

  try {
    const res = await fetch(withClient('/api/playlists'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) throw new Error('create failed');
    const data = await res.json();
    await loadPlaylists();
    renderPlaylistNav();

    if (trackPendingAdd && data.playlist) {
      await fetch(withClient(`/api/playlists/${data.playlist.id}/tracks`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track: trackPendingAdd }),
      });
      await loadPlaylists();
      renderPlaylistNav();
    }
  } catch (err) {
    alert('Gagal membuat playlist. Cek koneksi lalu coba lagi.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Buat';
    closePlaylistModal();
  }
});

addToPlaylistBtn.addEventListener('click', () => {
  if (currentTrack) openAddToPlaylistModal(currentTrack);
});

// ---------------------------------------------------------------------
// Playback
// ---------------------------------------------------------------------
async function playTrack(track, contextList) {
  if (contextList) {
    queue = contextList;
    currentIndex = contextList.findIndex((t) => t.id === track.id);
    // New context (new playlist/search results opened) — start a fresh
    // shuffle cycle and clear the "previous" trail from the old context.
    shuffleBag = [];
    shuffleHistory = [];
  }
  currentTrack = track;
  await loadAndPlay(track);
  if (!lyricsPanel.hidden) fetchLyrics(track);
}

let failStreak = 0;
async function loadAndPlay(track) {
  transport.hidden = false;
  npTitle.textContent = track.title;
  npArtist.textContent = track.artist;
  npArt.src = track.thumbnail || '';
  playBtn.innerHTML = ICONS.loading;
  platter.classList.remove('platter--spinning');
  highlightPlayingRow(track.id);

  try {
    const src = `/api/audio/${encodeURIComponent(track.id)}`;
    try {
      audio.src = src;
      await audio.play();
    } catch (first) {
      if (currentTrack && currentTrack.id !== track.id) return; // user sudah ganti lagu
      audio.src = `${src}?r=${Date.now()}`; // coba sekali lagi (server resolve ulang)
      await audio.play();
    }
    failStreak = 0;
    isPlaying = true;
    playBtn.innerHTML = ICONS.pause;
    platter.classList.add('platter--spinning');

    recordRecentlyPlayed(track);
    if (currentPage === 'search' && !searchBrowse.hidden) renderRecentGrid();
    updateMediaSession(track);
  } catch (err) {
    if (currentTrack && currentTrack.id !== track.id) return;
    playBtn.innerHTML = ICONS.play;
    npArtist.textContent = 'Gagal memutar — coba lagu lain';
    console.error(err);
    fetch(`/api/debug/stream/${encodeURIComponent(track.id)}`).then((r) => r.json()).then((d) => console.error('Detail stream:', d)).catch(() => {});
    if (++failStreak <= 3 && queue.length > 1) { toast('Lagu ini tidak bisa diputar, lanjut ke berikutnya…'); setTimeout(playNext, 1200); }
    else toast('Lagu ini tidak bisa diputar.');
  }
}

function highlightPlayingRow(trackId) {
  document.querySelectorAll('.track').forEach((row) => row.classList.remove('track--playing'));
  const idx = queue.findIndex((t) => t.id === trackId);
  if (idx < 0) return;
  // Only one of the two tracklist containers is populated/visible at a
  // time in practice, so just check both.
  [searchResults, libraryResults].forEach((container) => {
    const rows = container.querySelectorAll('.track');
    if (rows[idx]) rows[idx].classList.add('track--playing');
  });
}

function togglePlayPause() {
  if (!audio.src) return;
  if (isPlaying) {
    audio.pause(); isPlaying = false; playBtn.innerHTML = ICONS.play;
    platter.classList.remove('platter--spinning');
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
  } else {
    audio.play(); isPlaying = true; playBtn.innerHTML = ICONS.pause;
    platter.classList.add('platter--spinning');
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
  }
}

// Deals a fresh random order of every queue index except `excludeIdx`
// (the track currently playing), Fisher-Yates shuffled. Called again
// automatically whenever the bag runs out, so each lap through the
// playlist gets reshuffled rather than repeating the same jump order.
function dealShuffleBag(excludeIdx) {
  const bag = queue.map((_, i) => i).filter((i) => i !== excludeIdx);
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function playPrevious() {
  if (shuffle) {
    if (shuffleHistory.length === 0) return; // nothing earlier in this random path
    currentIndex = shuffleHistory.pop();
    currentTrack = queue[currentIndex];
    loadAndPlay(currentTrack);
    if (!lyricsPanel.hidden) fetchLyrics(currentTrack);
    return;
  }
  if (currentIndex <= 0) return;
  currentIndex -= 1;
  currentTrack = queue[currentIndex];
  loadAndPlay(currentTrack);
  if (!lyricsPanel.hidden) fetchLyrics(currentTrack);
}

async function playNext() {
  if (shuffle && queue.length > 1) {
    if (shuffleBag.length === 0) shuffleBag = dealShuffleBag(currentIndex);
    shuffleHistory.push(currentIndex);
    currentIndex = shuffleBag.pop();
    currentTrack = queue[currentIndex];
    await loadAndPlay(currentTrack);
    if (!lyricsPanel.hidden) fetchLyrics(currentTrack);
    return;
  }

  if (!shuffle && currentIndex < queue.length - 1) {
    currentIndex += 1;
    currentTrack = queue[currentIndex];
    await loadAndPlay(currentTrack);
    if (!lyricsPanel.hidden) fetchLyrics(currentTrack);
    return;
  }
  // Queue exhausted (or too short to shuffle) — auto-continue instead of
  // just stopping, similar to Spotify/YouTube's autoplay. We don't have a
  // real "recommendations" API, so we approximate it: jump to a random,
  // unrelated genre/artist seed instead of staying stuck on the same artist.
  await autoContinue();
}

function setShuffle(on) {
  shuffle = on;
  try { localStorage.setItem('deckShuffle', on ? '1' : '0'); } catch (err) { /* ignore */ }
  shuffleBag = [];
  shuffleHistory = [];
  shuffleBtn.classList.toggle('ctrl--active', on);
}
shuffleBtn.classList.toggle('ctrl--active', shuffle);
shuffleBtn.addEventListener('click', () => setShuffle(!shuffle));

// A deliberately wide, genre-hopping pool of search seeds — auto-continue
// picks one at random each time, unrelated to the track that just ended,
// so it jumps around (e.g. Hindia -> a random Taylor Swift song) instead of
// staying stuck on the same artist/genre.
const AUTO_CONTINUE_SEEDS = [
  'lagu pop indonesia', 'lagu viral tiktok', 'lagu galau', 'lagu indie indonesia',
  'dangdut terbaru', 'lagu religi', 'city pop', 'k-pop hits',
  'pop hits', 'taylor swift', 'ed sheeran', 'billie eilish',
  'lofi chill', 'rock ballad', 'jazz standards', 'lagu anak band 90an',
  'reggae santai', 'edm dance', 'akustik cover', 'lagu daerah',
];

async function autoContinue() {
  playBtn.innerHTML = ICONS.loading;
  try {
    const seed = AUTO_CONTINUE_SEEDS[Math.floor(Math.random() * AUTO_CONTINUE_SEEDS.length)];
    const res = await fetch(`/api/search?q=${encodeURIComponent(seed)}`);
    const data = await res.json();
    if (!res.ok || !data.tracks || data.tracks.length === 0) {
      isPlaying = false; playBtn.innerHTML = ICONS.play; platter.classList.remove('platter--spinning');
      return;
    }

    const recentIds = new Set(loadRecent().map((t) => t.id));
    const excludeId = currentTrack ? currentTrack.id : null;
    let candidates = data.tracks.filter((t) => t.id !== excludeId && !recentIds.has(t.id));
    if (candidates.length === 0) candidates = data.tracks.filter((t) => t.id !== excludeId);
    if (candidates.length === 0) {
      isPlaying = false; playBtn.innerHTML = ICONS.play; platter.classList.remove('platter--spinning');
      return;
    }

    const next = candidates[Math.floor(Math.random() * candidates.length)];
    queue = [...queue, next];
    currentIndex = queue.length - 1;
    currentTrack = next;
    await loadAndPlay(next);
    if (!lyricsPanel.hidden) fetchLyrics(next);
  } catch (err) {
    isPlaying = false; playBtn.innerHTML = ICONS.play; platter.classList.remove('platter--spinning');
  }
}

playBtn.addEventListener('click', togglePlayPause);
prevBtn.addEventListener('click', playPrevious);
nextBtn.addEventListener('click', playNext);
audio.addEventListener('ended', playNext);
audio.addEventListener('timeupdate', () => {
  if (!audio.duration) return;
  seek.value = (audio.currentTime / audio.duration) * 100;
  seek.style.background = `linear-gradient(to right,#a78bfa ${seek.value}%,#4a4a4a ${seek.value}%)`;
  curTime.textContent = fmtTime(audio.currentTime);
  durTime.textContent = fmtTime(audio.duration);
});
seek.addEventListener('input', () => { if (audio.duration) audio.currentTime = (seek.value / 100) * audio.duration; });
volume.addEventListener('input', () => { audio.volume = volume.value / 100; });
audio.volume = volume.value / 100;

// ---------------------------------------------------------------------
// Media Session API — shows title/thumbnail/artist on the phone's lock
// screen & notification shade, with working play/pause/prev/next buttons
// there. Supported on Android Chrome; Safari/iOS support is partial.
// ---------------------------------------------------------------------
function setupMediaSession() {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.setActionHandler('play', () => { if (!isPlaying) togglePlayPause(); });
  navigator.mediaSession.setActionHandler('pause', () => { if (isPlaying) togglePlayPause(); });
  navigator.mediaSession.setActionHandler('previoustrack', playPrevious);
  navigator.mediaSession.setActionHandler('nexttrack', playNext);
}

function updateMediaSession(track) {
  if (!('mediaSession' in navigator)) return;
  const artwork = track.thumbnail
    ? [96, 128, 192, 256, 384, 512].map((size) => ({ src: track.thumbnail, sizes: `${size}x${size}`, type: 'image/jpeg' }))
    : [];
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title || 'Untitled',
    artist: track.artist || 'Unknown',
    album: 'Deck',
    artwork,
  });
  navigator.mediaSession.playbackState = 'playing';
}

// ---------------------------------------------------------------------
// Lyrics
// ---------------------------------------------------------------------
lyricsBtn.addEventListener('click', () => {
  lyricsPanel.hidden = !lyricsPanel.hidden;
  if (!lyricsPanel.hidden && currentTrack) fetchLyrics(currentTrack);
});
closeLyrics.addEventListener('click', () => { lyricsPanel.hidden = true; });

async function fetchLyrics(track) {
  lyricsBody.innerHTML = '<p class="lyrics__empty">Memuat lirik…</p>';
  try {
    const url = `/api/lyrics?title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist)}`;
    const res = await fetch(url);
    const data = await res.json();

    if (!res.ok || !data.found || !data.plainLyrics) {
      lyricsBody.innerHTML = '<p class="lyrics__empty">Lirik tidak ditemukan untuk lagu ini.</p>';
      return;
    }

    lyricsBody.innerHTML = `
      <div>${escapeHtml(data.plainLyrics)}</div>
      <div class="lyrics__source">Sumber: lrclib.net — kualitas &amp; akurasi tidak dijamin.</div>
    `;
  } catch (err) {
    lyricsBody.innerHTML = '<p class="lyrics__empty">Gagal memuat lirik.</p>';
  }
}

// ---------------------------------------------------------------------
// Playlist cover — "sampul" of a playlist. Defaults to the first track's
// thumbnail, but the user can pick any track's thumbnail already in the
// playlist, or paste their own image URL, via the cover-picker modal.
// ---------------------------------------------------------------------
function effectiveCover(playlist) {
  return playlist.cover || playlist.tracks[0]?.thumbnail || null;
}

function openCoverModal(playlistId) {
  const playlist = playlists.find((p) => p.id === playlistId);
  if (!playlist) return;

  const seen = new Set();
  const thumbs = [];
  playlist.tracks.forEach((t) => {
    if (t.thumbnail && !seen.has(t.thumbnail)) {
      seen.add(t.thumbnail);
      thumbs.push(t);
    }
  });

  coverPickerGrid.innerHTML = '';
  if (thumbs.length === 0) {
    coverPickerLabel.textContent = 'Belum ada lagu dengan thumbnail di playlist ini.';
  } else {
    coverPickerLabel.textContent = 'Pilih dari lagu di playlist ini';
    thumbs.forEach((t, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cover-picker__item' + (playlist.cover === t.thumbnail ? ' cover-picker__item--active' : '');
      btn.style.setProperty('--i', i);
      btn.title = t.title;
      btn.innerHTML = `<img src="${t.thumbnail}" alt="" loading="lazy" />`;
      btn.addEventListener('click', () => saveCover(playlistId, t.thumbnail));
      coverPickerGrid.appendChild(btn);
    });
  }

  coverUrlInput.value = '';
  openModalEl(coverModal);
}

function closeCoverModalFn() {
  closeModalEl(coverModal);
}

async function saveCover(playlistId, coverUrl) {
  try {
    const res = await fetch(withClient(`/api/playlists/${playlistId}`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cover: coverUrl || '' }),
    });
    if (!res.ok) throw new Error('cover update failed');
  } catch (err) {
    alert('Gagal mengubah sampul playlist. Coba lagi.');
    return;
  }
  await loadPlaylists();
  closeCoverModalFn();
  if (activeLibraryPlaylistId === playlistId) openPlaylist(playlistId);
  else renderPlaylistGrid();
}

libraryCoverBtn.addEventListener('click', () => {
  if (activeLibraryPlaylistId) openCoverModal(activeLibraryPlaylistId);
});
closeCoverModalBtn.addEventListener('click', closeCoverModalFn);
coverModal.addEventListener('click', (e) => { if (e.target === coverModal) closeCoverModalFn(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !coverModal.hidden) closeCoverModalFn();
});

coverUrlForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const url = coverUrlInput.value.trim();
  if (!url || !activeLibraryPlaylistId) return;
  saveCover(activeLibraryPlaylistId, url);
});

coverResetBtn.addEventListener('click', () => {
  if (!activeLibraryPlaylistId) return;
  saveCover(activeLibraryPlaylistId, '');
});

// ---------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------
(async function init() {
  setupMediaSession();
  await loadPlaylists();
  renderPlaylistNav();
  showPage('home');
})();

// ---------------------------------------------------------------------
// Now Playing (layar penuh): buka dengan klik info lagu di player bar.
// ---------------------------------------------------------------------
const np = el('np');
const npbSeek = el('npbSeek');
function openNP() { if (!currentTrack) return; np.classList.add('np--open'); renderNPQueue(); }
function closeNP() { np.classList.remove('np--open'); }
function syncNP() {
  if (!currentTrack) return;
  const art = currentTrack.thumbnail || '';
  el('npbArt').src = art;
  el('npBg').style.backgroundImage = art ? `url("${art}")` : 'none';
  el('npbTitle').textContent = currentTrack.title;
  el('npbArtist').textContent = currentTrack.artist;
  el('npbPlay').innerHTML = playBtn.innerHTML;
  el('npbShuffle').classList.toggle('ctrl--active', shuffle);
  if (np.classList.contains('np--queue')) renderNPQueue();
}
function renderNPQueue() {
  const ol = el('npQueue');
  ol.innerHTML = '';
  queue.forEach((t, i) => {
    const li = document.createElement('li');
    if (currentTrack && t.id === currentTrack.id) li.className = 'is-now';
    li.innerHTML = `<img src="${t.thumbnail || ''}" alt="" loading="lazy" /><div><b>${escapeHtml(t.title)}</b><small>${escapeHtml(t.artist)}</small></div>`;
    li.addEventListener('click', () => { currentIndex = i; playTrack(t); });
    ol.appendChild(li);
  });
}
['npTitle', 'npArtist'].forEach((id) => el(id).closest('.transport__meta').addEventListener('click', (e) => {
  if (!e.target.closest('#addToPlaylistBtn')) openNP();
}));
el('npClose').addEventListener('click', closeNP);
el('npAdd').addEventListener('click', () => { if (currentTrack) openAddToPlaylistModal(currentTrack); });
el('npbPlay').addEventListener('click', togglePlayPause);
el('npbPrev').addEventListener('click', playPrevious);
el('npbNext').addEventListener('click', playNext);
el('npbShuffle').addEventListener('click', () => { setShuffle(!shuffle); syncNP(); });
el('npbLyrics').addEventListener('click', () => { lyricsPanel.hidden = false; if (currentTrack) fetchLyrics(currentTrack); });
el('npbQueue').addEventListener('click', () => {
  const on = np.classList.toggle('np--queue');
  el('npbQueue').classList.toggle('is-on', on);
  if (on) renderNPQueue();
});
npbSeek.addEventListener('input', () => { if (audio.duration) audio.currentTime = (npbSeek.value / 100) * audio.duration; });
audio.addEventListener('timeupdate', () => {
  if (!audio.duration) return;
  npbSeek.value = (audio.currentTime / audio.duration) * 100;
  npbSeek.style.background = `linear-gradient(to right,var(--accent) ${npbSeek.value}%,#4a4a4a ${npbSeek.value}%)`;
  el('npbCur').textContent = fmtTime(audio.currentTime);
  el('npbDur').textContent = fmtTime(audio.duration);
});
['play', 'pause', 'loadstart', 'playing'].forEach((ev) => audio.addEventListener(ev, () => setTimeout(syncNP, 0)));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeNP(); });
