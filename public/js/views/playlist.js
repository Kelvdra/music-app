// views/playlist.js — halaman satu playlist (publik/private), dengan aksi pemilik dan pengunjung.
import { del, get, post } from '../api.js';
import { confirmDialog, openEditPlaylist } from '../modals.js';
import { playList } from '../player.js';
import { navigate } from '../router.js';
import { state } from '../store.js';
import { $, avatar, cover, emptyState, errorState, html, icon, loginPrompt, plural, profileHref, safeImg, setHTML, skeletonGrid, tint, toast, visibilityBadge } from '../ui.js';
import { bindTracklist, trackRows } from './tracklist.js';

const SORTS = [['added_asc', 'Urutan ditambahkan'], ['added_desc', 'Terbaru ditambahkan'], ['name_asc', 'Judul (A–Z)']];

function sortTracks(tracks, mode) {
  const list = [...tracks];
  if (mode === 'name_asc') list.sort((a, b) => a.title.localeCompare(b.title, 'id', { sensitivity: 'base' }));
  else if (mode === 'added_desc') list.reverse();
  return list;
}

export default async function playlistView({ el, params, signal }) {
  setHTML(el, html`<div class="page">${skeletonGrid(3)}</div>`);
  let playlist;
  try { playlist = (await get(`/api/playlists/${encodeURIComponent(params.id)}`, { signal })).playlist; }
  catch (err) {
    if (err.name === 'AbortError') return;
    if (err.status === 404) {
      setHTML(el, html`<div class="page">${emptyState({ icon: 'lock', title: 'Playlist tidak ditemukan', text: 'Playlist ini mungkin sudah dihapus, atau bersifat private.',
        action: state.user ? html`<a class="btn btn--outline" href="/" data-link>Ke beranda</a>` : html`<a class="btn btn--primary" href="/login?next=${encodeURIComponent(location.pathname)}" data-link>Masuk jika ini playlistmu</a>` })}</div>`);
      document.title = 'Playlist tidak ditemukan · Deck';
      return;
    }
    setHTML(el, html`<div class="page">${errorState(err.message)}</div>`);
    $('[data-retry]', el)?.addEventListener('click', () => playlistView({ el, params, signal }));
    return;
  }

  const p = playlist;
  document.title = `${p.name} · Deck`;
  const sortKey = `deck:sort:${p.id}`;
  let sort = localStorage.getItem(sortKey) || 'added_asc';
  if (!SORTS.some(([k]) => k === sort)) sort = 'added_asc';
  const [c1, c2] = tint(p.id);
  const canShare = p.visibility === 'public';

  function paint() {
    const ordered = sortTracks(p.tracks, sort);
    setHTML(el, html`
      <div class="page page--bleed">
        <header class="phead" style="--c1:${c1};--c2:${c2}">
          <div class="phead__cover">${cover(p, 'cover--xl')}</div>
          <div class="phead__info">
            <div class="phead__kind">${p.isOwner
              ? html`<button type="button" class="badge-btn" id="editVis" title="Ubah visibilitas">${visibilityBadge(p.visibility)}</button>`
              : visibilityBadge(p.visibility)}<span>Playlist</span></div>
            <h1 class="phead__title">${p.name}</h1>
            ${p.description ? html`<p class="phead__desc">${p.description}</p>` : ''}
            <div class="phead__meta">
              <a class="phead__owner" href="${profileHref(p.owner.username)}" data-link>${avatar(p.owner, 24)}<b>${p.owner.displayName}</b></a>
              <span>${plural(p.trackCount, 'lagu')}</span>
              ${p.visibility === 'public' ? html`<span>${plural(p.saveCount, 'tersimpan')}</span>` : ''}
            </div>
          </div>
        </header>

        <div class="actionbar">
          <button type="button" class="btn btn--primary btn--lg" id="playAll" ${p.tracks.length ? '' : 'disabled'}>${icon('play')}Putar</button>
          <button type="button" class="btn btn--outline btn--lg" id="shuffleAll" ${p.tracks.length ? '' : 'disabled'}>${icon('shuffle')}Acak</button>
          ${!p.isOwner ? html`<button type="button" class="btn btn--outline btn--lg ${p.saved ? 'is-saved' : ''}" id="saveBtn" aria-pressed="${String(!!p.saved)}">${icon('bookmark')}<span class="lbl">${p.saved ? 'Tersimpan' : 'Simpan'}</span></button>` : ''}
          ${canShare ? html`<button type="button" class="btn btn--ghost btn--lg" id="shareBtn">${icon('link')}Bagikan</button>` : ''}
          ${p.isOwner ? html`<button type="button" class="btn btn--ghost btn--lg" id="editBtn">${icon('edit')}Ubah</button>` : ''}
          <span class="grow"></span>
          ${p.tracks.length > 1 ? html`<label class="select"><span class="sr-only">Urutkan</span><select id="sortSel">${SORTS.map(([k, l]) => html`<option value="${k}" ${k === sort ? 'selected' : ''}>${l}</option>`)}</select></label>` : ''}
        </div>
        ${p.isOwner && p.visibility === 'private' ? html`<p class="notice">${icon('lock')}Playlist ini private. Ubah ke publik jika ingin orang lain bisa menemukan dan memutarnya.</p>` : ''}

        <div id="tracks">${p.tracks.length ? trackRows(ordered, { removable: p.isOwner }) : emptyState({ title: 'Playlist ini masih kosong',
          text: p.isOwner ? 'Cari lagu lalu tekan tombol + untuk menyimpannya di sini.' : 'Pemiliknya belum menambahkan lagu.',
          action: p.isOwner ? html`<a class="btn btn--primary" href="/search" data-link>Cari lagu</a>` : '' })}</div>
      </div>`);

    if (p.tracks.length) bindTracklist(el, ordered, { onRemove });
    $('#playAll', el)?.addEventListener('click', () => playList(ordered));
    $('#shuffleAll', el)?.addEventListener('click', () => playList(ordered, { shuffle: true }));
    $('#sortSel', el)?.addEventListener('change', (e) => { sort = e.target.value; try { localStorage.setItem(sortKey, sort); } catch { /* abaikan */ } paint(); });
    const edit = () => openEditPlaylist(p, { onSaved: () => playlistView({ el, params, signal }), onDeleted: () => navigate('/library', { replace: true }) });
    $('#editBtn', el)?.addEventListener('click', edit);
    $('#editVis', el)?.addEventListener('click', edit);
    $('#shareBtn', el)?.addEventListener('click', share);
    $('#saveBtn', el)?.addEventListener('click', toggleSave);
  }

  async function onRemove(track) {
    const ok = await confirmDialog({ title: 'Hapus dari playlist?', text: `“${track.title}” akan dikeluarkan dari “${p.name}”.`, confirmLabel: 'Hapus', danger: true });
    if (!ok) return;
    try {
      await del(`/api/playlists/${p.id}/tracks/${encodeURIComponent(track.id)}`);
      p.tracks = p.tracks.filter((t) => t.id !== track.id);
      p.trackCount = p.tracks.length;
      toast('Lagu dihapus dari playlist');
      paint();
    } catch (err) { toast(err.message, { type: 'error' }); }
  }

  async function share() {
    const url = `${location.origin}/playlist/${p.id}`;
    try {
      if (navigator.share) { await navigator.share({ title: p.name, text: `Dengarkan “${p.name}” di Deck`, url }); return; }
      await navigator.clipboard.writeText(url);
      toast('Tautan playlist disalin', { type: 'success' });
    } catch (err) {
      if (err.name === 'AbortError') return;
      window.prompt('Salin tautan ini:', url);
    }
  }

  async function toggleSave() {
    if (!state.user) { navigate(`/login?next=${encodeURIComponent(location.pathname)}`); return; }
    const btn = $('#saveBtn', el);
    btn.disabled = true;
    try {
      if (p.saved) { await del(`/api/playlists/${p.id}/save`); p.saved = false; p.saveCount = Math.max(0, p.saveCount - 1); toast('Dihapus dari playlist tersimpan'); }
      else { await post(`/api/playlists/${p.id}/save`); p.saved = true; p.saveCount += 1; toast('Disimpan ke Koleksi', { type: 'success' }); }
      paint();
    } catch (err) { toast(err.message, { type: 'error' }); btn.disabled = false; }
  }

  paint();
}
