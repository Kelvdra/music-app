// views/tracklist.js — daftar lagu yang dipakai di hasil pencarian dan halaman playlist.
import { openAddToPlaylist } from '../modals.js';
import { playTrack } from '../player.js';
import { $$, html, icon, safeImg } from '../ui.js';

export function trackRows(tracks, { removable = false } = {}) {
  return html`<ol class="tracklist">${tracks.map((t, i) => html`
    <li class="track" data-vid="${t.id}" data-i="${i}" tabindex="0" role="button" aria-label="Putar ${t.title}">
      <span class="track__index"><span class="track__num">${i + 1}</span><span class="track__eq" aria-hidden="true"><i></i><i></i><i></i></span><span class="track__playicon">${icon('play')}</span></span>
      <span class="track__artwrap">${safeImg(t.thumbnail) ? html`<img class="track__art" src="${safeImg(t.thumbnail)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : html`<span class="track__art track__art--ph">${icon('lyrics')}</span>`}</span>
      <span class="track__body"><span class="track__title">${t.title}</span><span class="track__artist">${t.artist || ''}</span></span>
      <span class="track__duration">${t.duration || ''}</span>
      <span class="track__actions">
        <button type="button" class="track__action" data-act="add" aria-label="Simpan ke playlist">${icon('plus')}</button>
        ${removable ? html`<button type="button" class="track__action track__action--danger" data-act="remove" aria-label="Hapus dari playlist">${icon('trash')}</button>` : ''}
      </span>
    </li>`)}</ol>`;
}

export function bindTracklist(container, tracks, { onRemove } = {}) {
  const byId = new Map(tracks.map((t) => [t.id, t]));
  $$('.track', container).forEach((row) => {
    const track = byId.get(row.dataset.vid);
    const play = () => playTrack(track, tracks);
    row.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) { play(); return; }
      e.stopPropagation();
      if (btn.dataset.act === 'add') openAddToPlaylist(track);
      else if (btn.dataset.act === 'remove') onRemove?.(track);
    });
    row.addEventListener('keydown', (e) => { if (e.target === row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); play(); } });
  });
}
