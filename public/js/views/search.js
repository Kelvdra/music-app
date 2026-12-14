// views/search.js — pencarian lagu (YouTube), playlist publik, dan profil.
import { get } from '../api.js';
import { loadRecent, playTrack } from '../player.js';
import { setQuery } from '../router.js';
import { readJSON, state, userKey, writeJSON } from '../store.js';
import { $, $$, emptyState, errorState, html, icon, loginPrompt, playlistCard, section, setHTML, trackCard, userCard } from '../ui.js';
import { bindTracklist, trackRows } from './tracklist.js';

const MOODS = ['Santai', 'Galau', 'Semangat', 'Fokus', 'Pesta', 'Tidur', 'Perjalanan', 'Olahraga'];
const TABS = [['songs', 'Lagu'], ['playlists', 'Playlist'], ['people', 'Profil']];

function recordSearch(q) {
  const norm = q.trim().toLowerCase();
  if (!norm) return;
  const hist = readJSON(userKey('searches'), {});
  hist[norm] = (hist[norm] || 0) + 1;
  writeJSON(userKey('searches'), hist);
}

export default async function searchView({ el, query, signal }) {
  document.title = 'Cari · Deck';
  let q = (query.q || '').trim();
  let tab = TABS.some(([k]) => k === query.t) ? query.t : 'songs';
  let seq = 0;
  const discoverCache = new Map();

  setHTML(el, html`
    <div class="page">
      <header class="page__head"><h1>Cari</h1></header>
      <div class="searchwrap">
        <form class="searchbox" id="searchForm" role="search">
          <span class="searchbox__ic">${icon('search')}</span>
          <input id="q" type="search" enterkeyhint="search" placeholder="Lagu, artis, playlist, atau nama pengguna" autocomplete="off" autocapitalize="off" spellcheck="false"
            role="combobox" aria-expanded="false" aria-controls="sugg" aria-autocomplete="list" value="${q}" aria-label="Kata kunci pencarian" />
          <button type="submit" class="btn btn--primary btn--sm">Cari</button>
        </form>
        <ul class="sugg" id="sugg" role="listbox" aria-label="Saran pencarian" hidden></ul>
      </div>
      <div class="tabs" role="tablist" aria-label="Jenis hasil">${TABS.map(([k, label]) => html`<button type="button" role="tab" class="tab" data-tab="${k}" aria-selected="${k === tab ? 'true' : 'false'}">${label}</button>`)}</div>
      <div id="results" class="results" aria-live="polite"></div>
    </div>`);

  const input = $('#q', el);
  const results = $('#results', el);

  function browse() {
    const recent = state.user ? loadRecent().slice(0, 12) : [];
    setHTML(results, html`
      ${recent.length ? section('Terakhir diputar', html`<div class="card-grid">${recent.map(trackCard)}</div>`) : ''}
      ${section('Jelajahi suasana', html`<div class="chips chips--wrap">${MOODS.map((m) => html`<button type="button" class="chip" data-mood="${m}">${m}</button>`)}</div>`)}
      <p class="hint">Tab <b>Playlist</b> dan <b>Profil</b> mencari playlist publik dan akun orang lain di Deck.</p>`);
    $$('[data-track-card]', results).forEach((b) => b.addEventListener('click', () => playTrack(recent.find((t) => t.id === b.dataset.trackCard), recent)));
    $$('[data-mood]', results).forEach((b) => b.addEventListener('click', () => { input.value = `lagu ${b.dataset.mood.toLowerCase()}`; switchTab('songs', true); }));
  }

  async function run() {
    const mine = ++seq;
    if (!q) { browse(); return; }
    if (tab === 'songs') {
      if (!state.user && !state.config.guestPlayback) { setHTML(results, loginPrompt('Mencari dan memutar lagu hanya untuk pengguna yang sudah masuk.', `/search?q=${encodeURIComponent(q)}`)); return; }
      setHTML(results, html`<div class="stage__state"><div class="vu" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div><p>Mencari “${q}”…</p></div>`);
      try {
        const { tracks } = await get(`/api/search?q=${encodeURIComponent(q)}`, { signal });
        if (mine !== seq) return;
        recordSearch(q);
        if (!tracks.length) { setHTML(results, emptyState({ title: 'Tidak ada hasil', text: `Tidak ada lagu untuk “${q}”. Coba kata kunci lain.` })); return; }
        setHTML(results, trackRows(tracks));
        bindTracklist(results, tracks);
      } catch (err) {
        if (err.name === 'AbortError' || mine !== seq) return;
        setHTML(results, errorState(err.message));
        $('[data-retry]', results)?.addEventListener('click', run);
      }
      return;
    }
    // playlist & profil: pencarian ke database, ringan
    let data = discoverCache.get(q);
    if (!data) {
      if (q.length < 2) { setHTML(results, html`<p class="hint">Ketik minimal 2 huruf.</p>`); return; }
      try { data = await get(`/api/discover/search?q=${encodeURIComponent(q.replace(/^@/, ''))}`, { signal }); discoverCache.set(q, data); }
      catch (err) { if (err.name === 'AbortError' || mine !== seq) return; setHTML(results, errorState(err.message)); $('[data-retry]', results)?.addEventListener('click', run); return; }
    }
    if (mine !== seq) return;
    if (tab === 'playlists') {
      setHTML(results, data.playlists.length
        ? html`<div class="card-grid">${data.playlists.map((p) => playlistCard(p))}</div>`
        : emptyState({ icon: 'globe', title: 'Tidak ada playlist publik', text: `Belum ada playlist publik yang cocok dengan “${q}”. Playlist private tidak pernah muncul di sini.` }));
    } else {
      setHTML(results, data.users.length
        ? html`<div class="people">${data.users.map(userCard)}</div>`
        : emptyState({ icon: 'users', title: 'Tidak ada profil', text: `Tidak ada pengguna yang cocok dengan “${q}”.` }));
    }
  }

  function switchTab(next, force = false) {
    if (next === tab && !force) return;
    tab = next;
    $$('.tab', el).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    q = input.value.trim();
    setQuery({ q, t: tab === 'songs' ? '' : tab });
    run();
  }

  // ---- saran pencarian (autocomplete) ----
  const sugg = $('#sugg', el);
  let items = [];       // [{text, kind: 'history' | 'suggest'}]
  let active = -1;
  let suggTimer; let suggCtl; let suggSeq = 0;
  const canSuggest = () => tab === 'songs' && (state.user || state.config.guestPlayback);

  function historyItems() {
    const hist = readJSON(userKey('searches'), {});
    return Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([text]) => ({ text, kind: 'history' }));
  }
  function closeSugg() {
    sugg.hidden = true; active = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant');
  }
  function renderSugg(typed) {
    if (!items.length) { closeSugg(); return; }
    const low = typed.toLowerCase();
    setHTML(sugg, html`${items.map((it, i) => html`
      <li role="option" id="sg${i}" class="sugg__item ${i === active ? 'is-active' : ''}" data-i="${i}" aria-selected="${String(i === active)}">
        <span class="sugg__ic">${icon(it.kind === 'history' ? 'clock' : 'search')}</span>
        <span class="sugg__text">${it.kind === 'suggest' && low && it.text.toLowerCase().startsWith(low)
          ? html`${it.text.slice(0, typed.length)}<b>${it.text.slice(typed.length)}</b>` : it.text}</span>
        <button type="button" class="sugg__fill" data-fill="${i}" tabindex="-1" aria-label="Isi kolom dengan ${it.text}">${icon('fill')}</button>
      </li>`)}`);
    sugg.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (active >= 0) input.setAttribute('aria-activedescendant', `sg${active}`); else input.removeAttribute('aria-activedescendant');
  }
  function choose(text) {
    input.value = text; closeSugg();
    q = text.trim(); setQuery({ q, t: tab === 'songs' ? '' : tab }); input.blur(); run();
  }
  async function updateSugg() {
    const typed = input.value.replace(/\s+/g, ' ').trimStart();
    if (!canSuggest()) { closeSugg(); return; }
    active = -1;
    if (typed.trim().length < 2) {
      items = typed.trim() ? [] : historyItems();
      renderSugg(typed); return;
    }
    const mine = ++suggSeq;
    suggCtl?.abort(); suggCtl = new AbortController();
    try {
      const { suggestions } = await get(`/api/suggest?q=${encodeURIComponent(typed.trim())}`, { signal: suggCtl.signal });
      if (mine !== suggSeq || document.activeElement !== input) return;
      items = suggestions.map((text) => ({ text, kind: 'suggest' }));
      renderSugg(typed);
    } catch { /* saran bersifat opsional */ }
  }
  input.addEventListener('focus', () => { if (canSuggest()) updateSugg(); });
  input.addEventListener('blur', () => setTimeout(closeSugg, 120));
  input.addEventListener('keydown', (e) => {
    if (sugg.hidden || !items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = e.key === 'ArrowDown' ? (active + 1) % items.length : (active - 1 + items.length) % items.length;
      renderSugg(input.value);
      $('.is-active', sugg)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(items[active].text); }
    else if (e.key === 'Escape') { closeSugg(); }
  });
  // mousedown (bukan click) supaya terjadi sebelum input kehilangan fokus
  sugg.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const fill = e.target.closest('[data-fill]');
    const li = e.target.closest('[data-i]');
    if (fill) { input.value = items[Number(fill.dataset.fill)].text + ' '; input.focus(); updateSugg(); return; }
    if (li) choose(items[Number(li.dataset.i)].text);
  });

  $$('.tab', el).forEach((b) => b.addEventListener('click', () => { closeSugg(); switchTab(b.dataset.tab); }));
  $('#searchForm', el).addEventListener('submit', (e) => {
    e.preventDefault();
    closeSugg();
    q = input.value.trim();
    setQuery({ q, t: tab === 'songs' ? '' : tab });
    input.blur();
    run();
  });
  let timer;
  input.addEventListener('input', () => {
    if (tab === 'songs') { // pencarian YouTube hanya saat Enter; saat mengetik cukup tampilkan saran
      clearTimeout(suggTimer); suggTimer = setTimeout(updateSugg, 180); return;
    }
    clearTimeout(timer);
    timer = setTimeout(() => { q = input.value.trim(); setQuery({ q, t: tab === 'songs' ? '' : tab }); run(); }, 350);
  });

  run();
  if (!q) input.focus({ preventScroll: true });
  return () => { clearTimeout(timer); clearTimeout(suggTimer); suggCtl?.abort(); };
}
