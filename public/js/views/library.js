// views/library.js — koleksi: playlist saya, playlist tersimpan, dan akun yang diikuti.
import { get } from '../api.js';
import { openCreatePlaylist } from '../modals.js';
import { navigate, setQuery } from '../router.js';
import { state } from '../store.js';
import { $, $$, emptyState, errorState, html, icon, loginPrompt, playlistCard, setHTML, skeletonGrid, userCard } from '../ui.js';

const TABS = [['mine', 'Playlist saya'], ['saved', 'Tersimpan'], ['following', 'Mengikuti']];

export default async function libraryView({ el, query, signal }) {
  document.title = 'Koleksi · Deck';
  if (!state.user) { setHTML(el, html`<div class="page">${loginPrompt('Masuk untuk membuat playlist, menyimpan playlist orang lain, dan mengikuti teman.', '/library')}</div>`); return; }
  let tab = TABS.some(([k]) => k === query.t) ? query.t : 'mine';

  setHTML(el, html`
    <div class="page">
      <header class="page__head page__head--row"><h1>Koleksi</h1>
        <button type="button" class="btn btn--primary" id="newPl">${icon('plus')}Playlist baru</button></header>
      <div class="tabs" role="tablist">${TABS.map(([k, l]) => html`<button type="button" role="tab" class="tab" data-tab="${k}" aria-selected="${String(k === tab)}">${l}</button>`)}</div>
      <div id="libBody"></div>
    </div>`);
  const body = $('#libBody', el);
  const create = () => openCreatePlaylist({ onCreated: (p) => navigate(`/playlist/${p.id}`) });
  $('#newPl', el).addEventListener('click', create);

  async function show() {
    setHTML(body, skeletonGrid(6));
    try {
      if (tab === 'mine') {
        const { playlists } = await get('/api/me/playlists', { signal });
        setHTML(body, playlists.length
          ? html`<div class="card-grid">${playlists.map((p) => playlistCard(p, { showOwner: false }))}</div>`
          : emptyState({ title: 'Belum ada playlist', text: 'Buat playlist pertamamu. Secara default playlist bersifat private — kamu yang menentukan kapan dibagikan.', action: html`<button type="button" class="btn btn--primary" data-create>${icon('plus')}Buat playlist</button>` }));
        $('[data-create]', body)?.addEventListener('click', create);
      } else if (tab === 'saved') {
        const { playlists } = await get('/api/me/saved', { signal });
        setHTML(body, playlists.length
          ? html`<div class="card-grid">${playlists.map((p) => playlistCard(p))}</div>`
          : emptyState({ icon: 'bookmark', title: 'Belum ada playlist tersimpan', text: 'Buka playlist publik milik orang lain lalu tekan “Simpan” agar muncul di sini.', action: html`<a class="btn btn--outline" href="/search?t=playlists" data-link>Cari playlist</a>` }));
      } else {
        const { users } = await get(`/api/users/${encodeURIComponent(state.user.username)}/following`, { signal });
        setHTML(body, users.length
          ? html`<div class="people">${users.map(userCard)}</div>`
          : emptyState({ icon: 'users', title: 'Belum mengikuti siapa pun', text: 'Cari pengguna lain dan ikuti mereka untuk melihat playlist publiknya di Beranda.', action: html`<a class="btn btn--outline" href="/search?t=people" data-link>Cari profil</a>` }));
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      setHTML(body, errorState(err.message));
      $('[data-retry]', body)?.addEventListener('click', show);
    }
  }

  $$('.tab', el).forEach((b) => b.addEventListener('click', () => {
    tab = b.dataset.tab;
    $$('.tab', el).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    setQuery({ t: tab === 'mine' ? '' : tab });
    show();
  }));
  show();
}
