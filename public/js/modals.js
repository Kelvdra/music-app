// modals.js — dialog dasar + dialog playlist (buat, tambah lagu, ubah) dan konfirmasi.
import { del, get, patch, post } from './api.js';
import { popOverlayUI, pushOverlay } from './overlay.js';
import { navigate, currentPath } from './router.js';
import { refreshPlaylists, state } from './store.js';
import { cover, html, icon, safeImg, setHTML, toast, $, $$ } from './ui.js';

const root = () => document.getElementById('modalRoot');

export function openModal({ title, content, onMount, className = '' }) {
  const previous = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = 'modal';
  setHTML(overlay, html`
    <div class="modal__card ${className}" role="dialog" aria-modal="true" aria-label="${title}">
      <div class="modal__head"><h2>${title}</h2><button type="button" class="icon-btn" data-close aria-label="Tutup">${icon('close')}</button></div>
      <div class="modal__body">${content}</div>
    </div>`);
  root().appendChild(overlay);
  document.body.classList.add('has-modal');
  requestAnimationFrame(() => overlay.classList.add('modal--open'));

  let closed = false;
  let overlayId = 0;
  const close = (result, fromPop = false) => {
    if (closed) return;
    closed = true;
    if (!fromPop) popOverlayUI(overlayId);
    overlay.classList.remove('modal--open');
    document.removeEventListener('keydown', onKey);
    document.body.classList.toggle('has-modal', root().children.length > 1);
    setTimeout(() => overlay.remove(), 180);
    if (previous && previous.focus) previous.focus();
    overlay.dispatchEvent(new CustomEvent('closed', { detail: result }));
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = $$('button:not([disabled]),input:not([disabled]),textarea,select,a[href],[tabindex]:not([tabindex="-1"])', overlay).filter((n) => n.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  document.addEventListener('keydown', onKey);
  overlayId = pushOverlay(() => close(undefined, true)); // tombol Back menutup dialog ini
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  $$('[data-close]', overlay).forEach((b) => b.addEventListener('click', () => close()));
  onMount?.(overlay, close);
  (overlay.querySelector('[autofocus]') || overlay.querySelector('input,textarea,button:not([data-close])') || overlay.querySelector('[data-close]'))?.focus();
  return { el: overlay, close };
}

export function confirmDialog({ title, text, confirmLabel = 'Ya, lanjutkan', danger = false }) {
  return new Promise((resolve) => {
    const { el } = openModal({
      title,
      className: 'modal__card--sm',
      content: html`<p class="modal__text">${text}</p>
        <div class="modal__actions"><button type="button" class="btn btn--outline" data-close>Batal</button>
        <button type="button" class="btn ${danger ? 'btn--danger' : 'btn--primary'}" data-ok>${confirmLabel}</button></div>`,
      onMount: (overlay, close) => $('[data-ok]', overlay).addEventListener('click', () => close(true)),
    });
    el.addEventListener('closed', (e) => resolve(e.detail === true));
  });
}

const visibilityField = (value = 'private') => html`
  <fieldset class="seg">
    <legend>Siapa yang bisa melihat</legend>
    <label class="seg__opt"><input type="radio" name="visibility" value="private" ${value === 'private' ? 'checked' : ''} />
      <span class="seg__body">${icon('lock')}<span><b>Private</b><small>Hanya kamu yang bisa melihat dan memutarnya.</small></span></span></label>
    <label class="seg__opt"><input type="radio" name="visibility" value="public" ${value === 'public' ? 'checked' : ''} />
      <span class="seg__body">${icon('globe')}<span><b>Publik</b><small>Muncul di pencarian dan di profilmu. Siapa pun bisa melihatnya.</small></span></span></label>
  </fieldset>`;

const formError = () => html`<p class="form-error" role="alert" data-error hidden></p>`;
function showError(form, msg) { const n = $('[data-error]', form); n.textContent = msg; n.hidden = !msg; }

// ---------------------------------------------------------------- buat playlist
export function openCreatePlaylist({ track = null, onCreated } = {}) {
  openModal({
    title: 'Playlist baru',
    content: html`<form class="form" novalidate>
      <label class="field"><span>Nama</span><input name="name" maxlength="80" required autocomplete="off" placeholder="Misalnya: Teman begadang" autofocus /></label>
      <label class="field"><span>Deskripsi <em>(opsional)</em></span><textarea name="description" maxlength="300" rows="2" placeholder="Ceritakan suasana playlist ini"></textarea></label>
      ${visibilityField('private')}
      ${formError()}
      <div class="modal__actions"><button type="button" class="btn btn--outline" data-close>Batal</button><button class="btn btn--primary" type="submit">Buat playlist</button></div>
    </form>`,
    onMount: (overlay, close) => {
      const form = $('form', overlay);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = form.name.value.trim();
        if (!name) { showError(form, 'Beri nama playlist dulu.'); form.name.focus(); return; }
        const btn = $('[type=submit]', form); btn.disabled = true; btn.textContent = 'Membuat…';
        try {
          const { playlist } = await post('/api/playlists', { name, description: form.description.value, visibility: form.visibility.value });
          if (track) await post(`/api/playlists/${playlist.id}/tracks`, { track });
          await refreshPlaylists();
          toast(track ? `Ditambahkan ke “${playlist.name}”` : 'Playlist dibuat', { type: 'success' });
          close(); onCreated?.(playlist);
        } catch (err) { showError(form, err.message); btn.disabled = false; btn.textContent = 'Buat playlist'; }
      });
    },
  });
}

// ---------------------------------------------------------------- tambah lagu ke playlist
export function openAddToPlaylist(track) {
  if (!state.user) { toast('Masuk dulu untuk menyimpan lagu ke playlist.'); navigate(`/login?next=${encodeURIComponent(currentPath())}`); return; }
  const { el } = openModal({
    title: 'Simpan ke playlist',
    content: html`<div class="pick" data-list><p class="modal__text">Memuat…</p></div>
      <button type="button" class="btn btn--outline btn--block" data-new>${icon('plus')}Playlist baru</button>`,
    onMount: async (overlay, close) => {
      $('[data-new]', overlay).addEventListener('click', () => { close(); openCreatePlaylist({ track }); });
      const list = $('[data-list]', overlay);
      let items;
      try { items = (await get(`/api/me/playlists?track=${encodeURIComponent(track.id)}`)).playlists; }
      catch (err) { list.textContent = err.message; return; }
      if (!items.length) { setHTML(list, html`<p class="modal__text">Kamu belum punya playlist. Buat yang pertama.</p>`); return; }
      setHTML(list, html`${items.map((p) => html`
        <button type="button" class="pick__row" data-pl="${p.id}" aria-pressed="${String(!!p.hasTrack)}">
          ${cover(p, 'cover--sm')}
          <span class="pick__text"><b>${p.name}</b><small>${p.visibility === 'private' ? 'Private' : 'Publik'} · ${p.trackCount} lagu</small></span>
          <span class="pick__check">${icon('check')}</span>
        </button>`)}`);
      $$('.pick__row', list).forEach((row) => row.addEventListener('click', async () => {
        const on = row.getAttribute('aria-pressed') === 'true';
        row.disabled = true;
        try {
          if (on) await del(`/api/playlists/${row.dataset.pl}/tracks/${encodeURIComponent(track.id)}`);
          else await post(`/api/playlists/${row.dataset.pl}/tracks`, { track });
          row.setAttribute('aria-pressed', String(!on));
          toast(on ? 'Dihapus dari playlist' : 'Ditambahkan ke playlist', { type: 'success', ms: 2200 });
          refreshPlaylists();
        } catch (err) { toast(err.message, { type: 'error' }); }
        row.disabled = false;
      }));
    },
  });
  return el;
}

// ---------------------------------------------------------------- ubah playlist
export function openEditPlaylist(playlist, { onSaved, onDeleted } = {}) {
  const thumbs = [...new Set((playlist.tracks || []).map((t) => safeImg(t.thumbnail)).filter(Boolean))].slice(0, 12);
  openModal({
    title: 'Ubah playlist',
    content: html`<form class="form" novalidate>
      <label class="field"><span>Nama</span><input name="name" maxlength="80" required value="${playlist.name}" autocomplete="off" /></label>
      <label class="field"><span>Deskripsi</span><textarea name="description" maxlength="300" rows="2">${playlist.description}</textarea></label>
      ${visibilityField(playlist.visibility)}
      <div class="field"><span>Sampul</span>
        ${thumbs.length ? html`<div class="thumbs">${thumbs.map((u) => html`<button type="button" class="thumbs__item ${playlist.cover === u ? 'is-active' : ''}" data-cover="${u}" aria-label="Pakai sebagai sampul"><img src="${u}" alt="" referrerpolicy="no-referrer" /></button>`)}</div>` : ''}
        <input name="cover" type="url" inputmode="url" placeholder="https://…  (kosongkan untuk sampul otomatis)" value="${playlist.cover}" autocomplete="off" />
      </div>
      ${formError()}
      <div class="modal__actions modal__actions--split">
        <button type="button" class="btn btn--danger-ghost" data-delete>${icon('trash')}Hapus</button>
        <span class="grow"></span>
        <button type="button" class="btn btn--outline" data-close>Batal</button><button class="btn btn--primary" type="submit">Simpan</button>
      </div>
    </form>`,
    onMount: (overlay, close) => {
      const form = $('form', overlay);
      $$('[data-cover]', overlay).forEach((b) => b.addEventListener('click', () => {
        form.cover.value = b.dataset.cover;
        $$('[data-cover]', overlay).forEach((x) => x.classList.toggle('is-active', x === b));
      }));
      $('[data-delete]', overlay).addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'Hapus playlist?', text: `“${playlist.name}” akan dihapus permanen, termasuk dari simpanan orang lain.`, confirmLabel: 'Hapus', danger: true });
        if (!ok) return;
        try { await del(`/api/playlists/${playlist.id}`); await refreshPlaylists(); toast('Playlist dihapus'); close(); onDeleted?.(); }
        catch (err) { toast(err.message, { type: 'error' }); }
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = form.name.value.trim();
        if (!name) { showError(form, 'Nama playlist tidak boleh kosong.'); return; }
        const btn = $('[type=submit]', form); btn.disabled = true;
        try {
          const { playlist: updated } = await patch(`/api/playlists/${playlist.id}`, {
            name, description: form.description.value, visibility: form.visibility.value, cover: form.cover.value.trim(),
          });
          await refreshPlaylists(); toast('Perubahan disimpan', { type: 'success' }); close(); onSaved?.(updated);
        } catch (err) { showError(form, err.message); btn.disabled = false; }
      });
    },
  });
}
