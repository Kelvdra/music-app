// main.js — titik masuk: sesi, rute, navigasi (sidebar/topbar/bottom nav), dan aksi global.
import { del, get, onUnauthorized, post } from './api.js';
import { openCreatePlaylist } from './modals.js';
import { highlightPlaying, initPlayer, isPlaying, playList } from './player.js';
import { navigate, onRoute, route, setExitBlocker, startRouter } from './router.js';
import { loadConfig, loadSession, setUser, state, subscribe } from './store.js';
import { $, $$, avatar, hydrateIcons, html, icon, profileHref, setHTML, toast } from './ui.js';
import authView from './views/auth.js';
import homeView from './views/home.js';
import libraryView from './views/library.js';
import playlistView from './views/playlist.js';
import profileView from './views/profile.js';
import searchView from './views/search.js';
import settingsView, { logout } from './views/settings.js';

// Dibuka dari aplikasi Android (Trusted Web Activity)? Referrer-nya android-app://… (hanya pada peluncuran).
if (document.referrer.startsWith('android-app://') || new URLSearchParams(location.search).get('source') === 'twa') {
  try { sessionStorage.setItem('deck:twa', '1'); } catch { /* abaikan */ }
}
const inNativeApp = () => sessionStorage.getItem('deck:twa') === '1';
const isInstalledApp = () => inNativeApp() || window.matchMedia('(display-mode: standalone)').matches;

// ---------------------------------------------------------------- rute
route('/', homeView, 'home');
route('/search', searchView, 'search');
route('/library', libraryView, 'library');
route('/playlist/:id', playlistView, 'playlist');
route('/u/:username', profileView, 'profile');
route('/settings', settingsView, 'settings');
route('/login', (ctx) => authView(ctx, 'login'), 'login');
route('/register', (ctx) => authView(ctx, 'register'), 'register');
route('/.*', ({ el }) => {
  document.title = 'Halaman tidak ditemukan · Deck';
  setHTML(el, html`<div class="page"><div class="empty"><span class="empty__ic">${icon('alert')}</span><h3>Halaman tidak ditemukan</h3><p>Alamat yang kamu buka tidak ada.</p><a class="btn btn--primary" href="/" data-link>Ke beranda</a></div></div>`);
}, 'notfound');

// ---------------------------------------------------------------- chrome (sidebar, topbar, nav)
function renderRail() {
  const box = $('#railLibrary');
  if (!state.user) {
    setHTML(box, html`<div class="rail__cta"><b>Mulai membuat playlist</b><p>Masuk untuk menyimpan lagu, membagikan playlist, dan mengikuti teman.</p>
      <a class="btn btn--primary btn--block" href="/register" data-link>Daftar gratis</a><a class="btn btn--outline btn--block" href="/login" data-link>Masuk</a></div>`);
    return;
  }
  const items = state.playlists;
  setHTML(box, html`
    <div class="rail__head"><span>Playlist saya</span><button type="button" class="icon-btn" id="railNew" aria-label="Playlist baru">${icon('plus')}</button></div>
    <ul class="rail__list">${items.length ? items.map((p) => html`
      <li><a class="rail__item" href="/playlist/${p.id}" data-link data-pl="${p.id}"><span class="rail__item-name">${p.name}</span>${p.visibility === 'private' ? html`<span class="rail__item-lock" title="Private">${icon('lock')}</span>` : ''}</a></li>`)
      : html`<li class="rail__empty">Belum ada playlist.</li>`}</ul>`);
  $('#railNew').addEventListener('click', () => openCreatePlaylist({ onCreated: (p) => navigate(`/playlist/${p.id}`) }));
  markActive();
}

function renderTopbar() {
  const box = $('#topbarAccount');
  const me = $('#navMe');
  if (!state.user) {
    setHTML(box, html`<a class="btn btn--ghost" href="/register" data-link>Daftar</a><a class="btn btn--primary" href="/login" data-link>Masuk</a>`);
    me.href = '/login'; me.lastElementChild.textContent = 'Masuk';
    return;
  }
  const u = state.user;
  setHTML(box, html`<button type="button" class="acct" id="acctBtn" aria-haspopup="menu" aria-expanded="false" aria-label="Menu akun">${avatar(u, 36)}</button>
    <div class="menu" id="acctMenu" role="menu" hidden>
      <a role="menuitem" href="${profileHref(u.username)}" data-link>${icon('user')}Profil</a>
      <a role="menuitem" href="/settings" data-link>${icon('settings')}Pengaturan</a>
      ${state.config.apkUrl && !isInstalledApp() ? html`<a role="menuitem" href="${state.config.apkUrl}" rel="noopener">${icon('download')}Unduh aplikasi Android</a>` : ''}
      <button role="menuitem" type="button" id="menuLogout">${icon('logout')}Keluar</button>
    </div>`);
  me.href = profileHref(u.username); me.lastElementChild.textContent = 'Profil';
  const btn = $('#acctBtn'), menu = $('#acctMenu');
  const close = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); });
  menu.addEventListener('click', (e) => { if (e.target.closest('a,button')) close(); });
  $('#menuLogout').addEventListener('click', logout);
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}

function markActive() {
  const path = location.pathname;
  const active = path === '/' ? 'home' : path.startsWith('/search') ? 'search' : path.startsWith('/library') ? 'library'
    : state.user && path === profileHref(state.user.username) ? 'me' : path.startsWith('/settings') || path === '/login' || path === '/register' ? 'me' : '';
  $$('[data-route]').forEach((a) => {
    const on = a.dataset.route === active;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $$('.rail__item').forEach((a) => a.classList.toggle('is-active', path === `/playlist/${a.dataset.pl}`));
  $('#backBtn').hidden = path === '/';
}

onRoute(() => { markActive(); });
$('#backBtn').addEventListener('click', () => (history.length > 1 ? history.back() : navigate('/')));

// ---------------------------------------------------------------- aksi global (delegasi)
document.addEventListener('click', async (e) => {
  const playBtn = e.target.closest('[data-play-playlist]');
  if (playBtn) {
    e.preventDefault(); e.stopPropagation();
    try {
      const { playlist } = await get(`/api/playlists/${encodeURIComponent(playBtn.dataset.playPlaylist)}`);
      playList(playlist.tracks);
    } catch (err) { toast(err.message, { type: 'error' }); }
    return;
  }
  const fol = e.target.closest('[data-follow]');
  if (fol) {
    e.preventDefault();
    if (!state.user) { navigate(`/login?next=${encodeURIComponent(location.pathname)}`); return; }
    const username = fol.dataset.follow;
    const was = fol.dataset.following === '1';
    fol.disabled = true;
    try {
      const res = was ? await del(`/api/users/${encodeURIComponent(username)}/follow`) : await post(`/api/users/${encodeURIComponent(username)}/follow`);
      $$(`[data-follow="${CSS.escape(username)}"]`).forEach((b) => {
        b.dataset.following = res.isFollowing ? '1' : '0';
        b.classList.toggle('btn--primary', !res.isFollowing);
        b.classList.toggle('btn--outline', res.isFollowing);
        b.classList.toggle('is-following', res.isFollowing);
        $('.lbl', b).textContent = res.isFollowing ? 'Mengikuti' : 'Ikuti';
      });
      $$(`[data-followers-of="${CSS.escape(username)}"]`).forEach((n) => { n.textContent = res.followers.toLocaleString('id-ID'); });
    } catch (err) { toast(err.message, { type: 'error' }); }
    fol.disabled = false;
  }
}, true);

// ---------------------------------------------------------------- impor playlist versi lama (per-perangkat)
async function maybeImportLegacy() {
  if (!state.user) return;
  const client = localStorage.getItem('deckClientId');
  const flag = `deck:legacy-import:${state.user.username}`;
  if (!client || localStorage.getItem(flag)) return;
  try {
    const { imported } = await post('/api/me/import-legacy', { client });
    localStorage.setItem(flag, '1');
    if (imported) { toast(`${imported} playlist lama dipindahkan ke akunmu (private).`, { type: 'success', ms: 6000 }); const { refreshPlaylists } = await import('./store.js'); refreshPlaylists(); }
  } catch { /* coba lagi lain kali */ }
}

// ---------------------------------------------------------------- PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('SW gagal:', e)));
}
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('#installBtn').hidden = false; });
$('#installBtn').addEventListener('click', async () => { if (!installEvt) return; $('#installBtn').hidden = true; installEvt.prompt(); await installEvt.userChoice; installEvt = null; });
window.addEventListener('appinstalled', () => { $('#installBtn').hidden = true; });

// ---------------------------------------------------------------- boot
onUnauthorized(() => { if (state.user) { setUser(null); toast('Sesimu berakhir. Silakan masuk lagi.'); } });
subscribe((what) => {
  if (what === 'user') { renderTopbar(); renderRail(); markActive(); maybeImportLegacy(); }
  if (what === 'playlists') renderRail();
});

(async function boot() {
  hydrateIcons();
  initPlayer();
  setExitBlocker(isPlaying);
  await Promise.all([loadConfig(), loadSession()]);
  renderTopbar(); renderRail(); markActive();
  startRouter();
  highlightPlaying();
  maybeImportLegacy();
})();
