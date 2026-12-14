// views/profile.js — profil publik: playlist, pengikut, dan yang diikuti.
import { get } from '../api.js';
import { setQuery } from '../router.js';
import { state } from '../store.js';
import { $, $$, avatar, emptyState, errorState, followButton, html, icon, playlistCard, plural, setHTML, skeletonGrid, tint, userCard } from '../ui.js';

const TABS = [['playlists', 'Playlist'], ['followers', 'Pengikut'], ['following', 'Mengikuti']];

export default async function profileView({ el, params, query, signal }) {
  setHTML(el, html`<div class="page">${skeletonGrid(3)}</div>`);
  let profile;
  try { profile = (await get(`/api/users/${encodeURIComponent(params.username)}`, { signal })).profile; }
  catch (err) {
    if (err.name === 'AbortError') return;
    document.title = 'Profil tidak ditemukan · Deck';
    setHTML(el, html`<div class="page">${err.status === 404
      ? emptyState({ icon: 'user', title: 'Profil tidak ditemukan', text: `Tidak ada pengguna dengan username “${params.username}”.`, action: html`<a class="btn btn--outline" href="/search?t=people" data-link>Cari profil</a>` })
      : errorState(err.message)}</div>`);
    $('[data-retry]', el)?.addEventListener('click', () => profileView({ el, params, query, signal }));
    return;
  }

  const u = profile;
  document.title = `${u.displayName} (@${u.username}) · Deck`;
  let tab = TABS.some(([k]) => k === query.t) ? query.t : 'playlists';
  const [c1, c2] = tint(u.username);

  setHTML(el, html`
    <div class="page page--bleed">
      <header class="prof" style="--c1:${c1};--c2:${c2}">
        <div class="prof__avatar">${avatar(u, 136)}</div>
        <div class="prof__info">
          <span class="prof__kind">Profil</span>
          <h1 class="prof__name">${u.displayName}</h1>
          <div class="prof__handle">@${u.username}</div>
          ${u.bio ? html`<p class="prof__bio">${u.bio}</p>` : ''}
          <div class="prof__stats">
            <span><b>${u.publicPlaylists.toLocaleString('id-ID')}</b> playlist publik</span>
            <button type="button" class="linklike" data-goto="followers"><b data-followers-of="${u.username}">${u.followers.toLocaleString('id-ID')}</b> pengikut</button>
            <button type="button" class="linklike" data-goto="following"><b>${u.following.toLocaleString('id-ID')}</b> mengikuti</button>
          </div>
        </div>
        <div class="prof__actions">
          ${u.isMe ? html`<a class="btn btn--outline" href="/settings" data-link>${icon('edit')}Ubah profil</a>` : followButton(u, { size: 'btn--lg' })}
        </div>
      </header>
      <div class="prof__body">
        <div class="tabs" role="tablist">${TABS.map(([k, l]) => html`<button type="button" role="tab" class="tab" data-tab="${k}" aria-selected="${String(k === tab)}">${l}</button>`)}</div>
        <div id="profBody"></div>
      </div>
    </div>`);

  const body = $('#profBody', el);
  const state_ = { followers: { users: [], more: false, loaded: 0 }, following: { users: [], more: false, loaded: 0 } };

  async function paintPeople(kind) {
    const s = state_[kind];
    if (!s.loaded) {
      setHTML(body, skeletonGrid(3));
      try {
        const data = await get(`/api/users/${encodeURIComponent(u.username)}/${kind}`, { signal });
        s.users = data.users; s.more = data.hasMore; s.loaded = 1;
      } catch (err) { if (err.name === 'AbortError') return; setHTML(body, errorState(err.message)); $('[data-retry]', body)?.addEventListener('click', () => paintPeople(kind)); return; }
    }
    if (tab !== kind) return;
    if (!s.users.length) {
      setHTML(body, emptyState({ icon: 'users', title: kind === 'followers' ? 'Belum ada pengikut' : 'Belum mengikuti siapa pun', text: kind === 'followers' && !u.isMe ? 'Jadilah yang pertama mengikuti akun ini.' : '' }));
      return;
    }
    setHTML(body, html`<div class="people">${s.users.map(userCard)}</div>${s.more ? html`<button type="button" class="btn btn--outline btn--block" id="more">Muat lebih banyak</button>` : ''}`);
    $('#more', body)?.addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      try {
        const data = await get(`/api/users/${encodeURIComponent(u.username)}/${kind}?offset=${s.users.length}`, { signal });
        s.users = [...s.users, ...data.users]; s.more = data.hasMore;
        paintPeople(kind);
      } catch { e.currentTarget.disabled = false; }
    });
  }

  async function show() {
    if (tab === 'playlists') {
      setHTML(body, skeletonGrid(6));
      try {
        const { playlists } = await get(`/api/users/${encodeURIComponent(u.username)}/playlists`, { signal });
        if (tab !== 'playlists') return;
        setHTML(body, playlists.length
          ? html`${u.isMe ? html`<p class="hint">Hanya kamu yang melihat playlist bertanda <b>gembok</b>. Orang lain hanya melihat yang publik.</p>` : ''}<div class="card-grid">${playlists.map((p) => playlistCard(p, { showOwner: false }))}</div>`
          : emptyState({ icon: 'globe', title: u.isMe ? 'Belum ada playlist' : 'Belum ada playlist publik', text: u.isMe ? 'Buat playlist dan ubah menjadi publik agar tampil di profilmu.' : 'Akun ini belum membagikan playlist.',
            action: u.isMe ? html`<a class="btn btn--primary" href="/library" data-link>Buka koleksi</a>` : '' }));
      } catch (err) { if (err.name === 'AbortError') return; setHTML(body, errorState(err.message)); $('[data-retry]', body)?.addEventListener('click', show); }
    } else paintPeople(tab);
  }

  const setTab = (next) => {
    tab = next;
    $$('.tab', el).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    setQuery({ t: tab === 'playlists' ? '' : tab });
    show();
  };
  $$('.tab', el).forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $$('[data-goto]', el).forEach((b) => b.addEventListener('click', () => setTab(b.dataset.goto)));
  show();
}
