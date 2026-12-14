// views/home.js — beranda: sambutan untuk tamu, rekomendasi dan feed untuk yang sudah masuk.
import { get } from '../api.js';
import { loadRecent, playTrack } from '../player.js';
import { readJSON, state, userKey } from '../store.js';
import { $, $$, errorState, followButton, html, icon, playlistCard, profileHref, avatar, section, setHTML, skeletonGrid, trackCard, safeImg } from '../ui.js';

const MOODS = ['Santai', 'Galau', 'Semangat', 'Fokus', 'Pesta', 'Tidur', 'Perjalanan', 'Olahraga'];

function greeting() {
  const h = new Date().getHours();
  return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
}

const hero = () => html`
  <div class="hero">
    <div class="hero__copy">
      <h1>Dengar, susun, dan bagikan playlistmu.</h1>
      <p>Buat playlist publik supaya orang lain bisa menemukannya, atau simpan sebagai private untuk dirimu sendiri. Ikuti teman dan lihat apa yang mereka putar.</p>
      <div class="hero__actions">
        <a class="btn btn--primary btn--lg" href="/register" data-link>Daftar gratis</a>
        <a class="btn btn--outline btn--lg" href="/login" data-link>Masuk</a>
      </div>
    </div>
  </div>`;

const moodChips = () => html`<div class="chips" role="list">${MOODS.map((m) => html`<a class="chip" role="listitem" href="/search?q=${encodeURIComponent(`lagu ${m.toLowerCase()}`)}&t=songs" data-link>${m}</a>`)}</div>`;

const row = (items) => html`<div class="hscroll">${items}</div>`;

const peopleRow = (people) => html`<div class="hscroll hscroll--people">${people.map((u) => html`
  <div class="person-card">
    <a href="${profileHref(u.username)}" data-link class="person-card__main">${avatar(u, 88)}<span class="person-card__name">${u.displayName}</span><span class="person-card__meta">@${u.username}</span></a>
    ${followButton(u, { size: 'btn--sm' })}
  </div>`)}</div>`;

function topQueries(n = 3) {
  const hist = readJSON(userKey('searches'), {});
  return Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, n).map(([q]) => q);
}
const recsCache = new Map();

export default async function homeView({ el, signal }) {
  document.title = 'Deck — musik, playlist, dan teman dengar';
  const loggedIn = !!state.user;
  setHTML(el, html`
    <div class="page">
      ${loggedIn ? html`<header class="page__head"><h1>${greeting()}, ${state.user.displayName.split(' ')[0]}</h1></header>${moodChips()}<div id="quick"></div>` : hero()}
      <div id="homeBody">${skeletonGrid(6)}</div>
    </div>`);

  // Akses cepat: lagu yang baru diputar
  const quick = $('#quick', el);
  const recent = loggedIn ? loadRecent().slice(0, 6) : [];
  if (quick && recent.length) {
    setHTML(quick, html`<div class="quick">${recent.map((t) => html`
      <button type="button" class="quick__tile" data-quick="${t.id}">${safeImg(t.thumbnail) ? html`<img src="${safeImg(t.thumbnail)}" alt="" referrerpolicy="no-referrer" />` : html`<span class="quick__ph">${icon('lyrics')}</span>`}<span>${t.title}</span></button>`)}</div>`);
    $$('[data-quick]', quick).forEach((b) => b.addEventListener('click', () => playTrack(recent.find((t) => t.id === b.dataset.quick), recent)));
  }

  const body = $('#homeBody', el);
  let data;
  try { data = await get('/api/discover/home', { signal }); }
  catch (err) {
    if (err.name === 'AbortError') return;
    setHTML(body, errorState(err.message));
    $('[data-retry]', body)?.addEventListener('click', () => homeView({ el, signal }));
    return;
  }

  const parts = [];
  if (data.fromFollowing.length) parts.push(section('Dari orang yang kamu ikuti', row(data.fromFollowing.map((p) => playlistCard(p)))));
  if (data.popular.length) parts.push(section('Playlist publik populer', row(data.popular.map((p) => playlistCard(p)))));
  if (data.recent.length) parts.push(section('Baru diperbarui', row(data.recent.map((p) => playlistCard(p)))));
  if (data.people.length) parts.push(section(loggedIn ? 'Profil untuk diikuti' : 'Pendengar di Deck', peopleRow(data.people)));
  if (!parts.length) {
    parts.push(html`<div class="empty"><span class="empty__ic">${icon('globe')}</span><h3>Belum ada playlist publik</h3>
      <p>${loggedIn ? 'Jadilah yang pertama: buat playlist lalu ubah visibilitasnya menjadi publik.' : 'Daftar dan buat playlist publik pertamamu.'}</p>
      <a class="btn btn--primary" href="${loggedIn ? '/library' : '/register'}" data-link>${loggedIn ? 'Buka koleksi' : 'Daftar gratis'}</a></div>`);
  }
  setHTML(body, html`${parts}<div id="recs"></div>`);

  // Rekomendasi lagu berdasarkan pencarian yang paling sering (butuh akun karena memakai pencarian YouTube)
  if (!loggedIn) return;
  const queries = topQueries();
  const recs = $('#recs', body);
  for (const q of queries) {
    if (signal.aborted) return;
    let tracks = recsCache.get(q);
    if (!tracks) {
      try { tracks = (await get(`/api/search?q=${encodeURIComponent(q)}`, { signal })).tracks.slice(0, 8); recsCache.set(q, tracks); }
      catch { continue; }
    }
    if (!tracks.length || !recs.isConnected) continue;
    const sec = document.createElement('div');
    setHTML(sec, section(`Karena kamu sering mencari “${q}”`, row(tracks.map(trackCard))));
    recs.appendChild(sec);
    $$('[data-track-card]', sec).forEach((b) => b.addEventListener('click', () => playTrack(tracks.find((t) => t.id === b.dataset.trackCard), tracks)));
  }
}
