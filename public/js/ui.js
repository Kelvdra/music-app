// ui.js — templating aman (escape otomatis), ikon, dan komponen visual yang dipakai banyak halaman.

// ---------------------------------------------------------------- templating
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(s);
const part = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(part).join('') : v === false || v == null ? '' : esc(v));

/** Template literal yang meng-escape semua nilai kecuali yang dibungkus raw()/html``. */
export function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < vals.length) out += part(vals[i]); });
  return new Raw(out);
}
export const setHTML = (el, r) => { el.innerHTML = r instanceof Raw ? r.s : String(r); return el; };

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ---------------------------------------------------------------- ikon
const P = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V10"/>',
  search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  library: '<rect x="3" y="4" width="4" height="16" rx="1"/><rect x="9" y="4" width="4" height="16" rx="1"/><path d="M15.6 6.2l3.5-1 3 13.6-3.5 1z"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
  repeat: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  repeatOne: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/><path d="M11 10h1v4"/>',
  volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>',
  lyrics: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  queue: '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="14" y2="18"/>',
  chevronDown: '<polyline points="6 9 12 15 18 9"/>',
  arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  settings: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  fill: '<line x1="17" y1="17" x2="7" y2="7"/><polyline points="7 17 7 7 17 7"/>',
  alert: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
};
const FILLED = {
  play: '<path d="M8 5v14l11-7z"/>',
  pause: '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>',
  prev: '<path d="M6 6h2v12H6z"/><path d="M20 6L10 12l10 6z"/>',
  next: '<path d="M16 6h2v12h-2z"/><path d="M4 6l10 6-10 6z"/>',
  more: '<circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/>',
};
const SPIN = '<circle cx="12" cy="12" r="9" opacity="0.25"/><path d="M21 12a9 9 0 0 0-9-9"/>';

export function icon(name, cls = '') {
  if (name === 'spinner') return raw(`<svg class="icon icon-spin ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${SPIN}</svg>`);
  if (FILLED[name]) return raw(`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${FILLED[name]}</svg>`);
  return raw(`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`);
}
export const iconStr = (name, cls) => icon(name, cls).s;

/** Isi semua <span data-icon="..."> di dalam root dengan SVG-nya. */
export function hydrateIcons(root = document) {
  $$('[data-icon]', root).forEach((n) => { if (!n.firstChild) n.innerHTML = iconStr(n.dataset.icon); });
}

// ---------------------------------------------------------------- util
export function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  return `${m}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}
export const plural = (n, one) => `${Number(n).toLocaleString('id-ID')} ${one}`;
export const safeImg = (url) => (typeof url === 'string' && url.startsWith('https://') ? url : '');
export const profileHref = (username) => `/u/${encodeURIComponent(username)}`;
export const playlistHref = (id) => `/playlist/${encodeURIComponent(id)}`;

function hashStr(s) { let h = 0; for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
/** Dua warna gelap yang stabil per teks — dipakai untuk sampul kosong dan avatar inisial. */
export function tint(seed) {
  const h = hashStr(String(seed || '?')) % 360;
  return [`hsl(${h} 48% 34%)`, `hsl(${(h + 48) % 360} 55% 22%)`];
}

// ---------------------------------------------------------------- komponen
export function avatar(user, size = 40) {
  const name = user?.displayName || user?.username || '?';
  const a = user?.avatar || '';
  const [c1, c2] = tint(user?.username || name);
  const style = `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px`;
  if (safeImg(a)) return html`<span class="avatar" style="${style}"><img src="${a}" alt="" referrerpolicy="no-referrer" loading="lazy" /></span>`;
  if (a) return html`<span class="avatar avatar--emoji" style="${style};background:linear-gradient(135deg,${c1},${c2})">${a}</span>`;
  return html`<span class="avatar" style="${style};background:linear-gradient(135deg,${c1},${c2})">${name.trim().charAt(0).toUpperCase()}</span>`;
}

/** Sampul playlist: gambar pilihan sendiri, mosaik 2×2 dari lagu, satu gambar, atau placeholder. */
export function cover(p, cls = '') {
  const own = safeImg(p.cover);
  const imgs = (p.covers || []).map(safeImg).filter(Boolean);
  const [c1, c2] = tint(p.id || p.name);
  let inner;
  if (own) inner = html`<img src="${own}" alt="" loading="lazy" referrerpolicy="no-referrer" />`;
  else if (imgs.length >= 4) inner = html`<span class="mosaic">${imgs.slice(0, 4).map((u) => html`<img src="${u}" alt="" loading="lazy" referrerpolicy="no-referrer" />`)}</span>`;
  else if (imgs.length) inner = html`<img src="${imgs[0]}" alt="" loading="lazy" referrerpolicy="no-referrer" />`;
  else inner = html`<span class="cover__empty">${icon('lyrics')}</span>`;
  return html`<span class="cover ${cls}" style="--c1:${c1};--c2:${c2}">${inner}</span>`;
}

export function visibilityBadge(visibility) {
  return visibility === 'public'
    ? html`<span class="badge">${icon('globe')}Publik</span>`
    : html`<span class="badge badge--private">${icon('lock')}Private</span>`;
}

export function playlistCard(p, { showOwner = true } = {}) {
  const meta = [showOwner ? `@${p.owner.username}` : null, plural(p.trackCount, 'lagu')].filter(Boolean).join(' · ');
  return html`
    <div class="card">
      <a class="card__link" href="${playlistHref(p.id)}" data-link aria-label="Buka playlist ${p.name}"></a>
      <div class="card__art">${cover(p)}
        ${p.trackCount ? html`<button type="button" class="card__play" data-play-playlist="${p.id}" aria-label="Putar ${p.name}">${icon('play')}</button>` : ''}
      </div>
      <div class="card__title">${p.visibility === 'private' ? html`<span class="card__lock" title="Private">${icon('lock')}</span>` : ''}${p.name}</div>
      <div class="card__meta">${meta}</div>
    </div>`;
}

export function trackCard(t) {
  return html`
    <button type="button" class="card card--track" data-track-card="${t.id}">
      <div class="card__art"><span class="cover"><img src="${safeImg(t.thumbnail)}" alt="" loading="lazy" referrerpolicy="no-referrer" /></span></div>
      <div class="card__title">${t.title}</div>
      <div class="card__meta">${t.artist || ''}</div>
    </button>`;
}

export function followButton(u, { size = '' } = {}) {
  if (u.isMe) return '';
  return html`<button type="button" class="btn ${u.isFollowing ? 'btn--outline is-following' : 'btn--primary'} ${size}" data-follow="${u.username}" data-following="${u.isFollowing ? 1 : 0}"><span class="lbl">${u.isFollowing ? 'Mengikuti' : 'Ikuti'}</span></button>`;
}

export function userCard(u) {
  return html`
    <div class="person">
      <a class="person__main" href="${profileHref(u.username)}" data-link>
        ${avatar(u, 56)}
        <span class="person__text">
          <span class="person__name">${u.displayName}</span>
          <span class="person__meta">@${u.username}${u.bio ? html` · ${u.bio}` : ''}</span>
        </span>
      </a>
      ${followButton(u, { size: 'btn--sm' })}
    </div>`;
}

export const section = (title, body, { action = '' } = {}) => html`
  <section class="section"><div class="section__head"><h2>${title}</h2>${action}</div>${body}</section>`;

export const skeletonGrid = (n = 6) => html`<div class="card-grid" aria-hidden="true">${Array.from({ length: n }, () => html`<div class="card"><div class="card__art skeleton"></div><div class="skeleton skeleton--line"></div><div class="skeleton skeleton--line skeleton--short"></div></div>`)}</div>`;

export const emptyState = ({ icon: ic = 'lyrics', title, text = '', action = '' }) => html`
  <div class="empty"><span class="empty__ic">${icon(ic)}</span><h3>${title}</h3>${text ? html`<p>${text}</p>` : ''}${action}</div>`;

export const errorState = (message, retry = true) => html`
  <div class="empty"><span class="empty__ic empty__ic--warn">${icon('alert')}</span><h3>Ada yang tidak beres</h3><p>${message}</p>${retry ? html`<button type="button" class="btn btn--outline" data-retry>Coba lagi</button>` : ''}</div>`;

export const loginPrompt = (text, next) => html`
  <div class="empty"><span class="empty__ic">${icon('user')}</span><h3>Masuk untuk melanjutkan</h3><p>${text}</p>
    <div class="empty__actions"><a class="btn btn--primary" href="/login?next=${encodeURIComponent(next || location.pathname)}" data-link>Masuk</a>
    <a class="btn btn--outline" href="/register?next=${encodeURIComponent(next || location.pathname)}" data-link>Daftar gratis</a></div></div>`;

// ---------------------------------------------------------------- toast
export function toast(message, { type = 'info', ms = 3600 } = {}) {
  const root = document.getElementById('toastRoot');
  const t = document.createElement('div');
  t.className = `toast toast--${type}`;
  t.setAttribute('role', type === 'error' ? 'alert' : 'status');
  t.textContent = message;
  root.replaceChildren(t);
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.remove(), ms);
}
