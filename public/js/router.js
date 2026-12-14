// router.js — router History API ringan (tanpa library). Server mengembalikan index.html untuk semua path.
import { consumePop, enqueue } from './overlay.js';
import { toast } from './ui.js';

const routes = [];
let current = null;
let onRender = () => {};

export function route(pattern, handler, name = '') {
  const keys = [];
  const rx = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
  routes.push({ rx, keys, handler, name });
}

export function navigate(path, { replace = false } = {}) {
  // lewat antrean riwayat supaya tidak berebut dengan overlay yang sedang ditutup
  return enqueue(() => {
    if (replace) history.replaceState({ deck: true }, '', path); else history.pushState({ deck: true }, '', path);
    resolve(true);
  });
}

export const currentPath = () => location.pathname + location.search;
export const onRoute = (fn) => { onRender = fn; };

async function resolve(scrollTop) {
  if (current?.controller) current.controller.abort();
  if (current?.cleanup) { try { current.cleanup(); } catch { /* abaikan */ } }

  const path = location.pathname;
  const query = Object.fromEntries(new URLSearchParams(location.search));
  let match = null;
  for (const r of routes) {
    const m = path.match(r.rx);
    if (m) { match = { r, params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) }; break; }
  }
  const fallback = routes.find((r) => r.name === 'notfound');
  const entry = match || { r: fallback, params: {} };
  const controller = new AbortController();
  current = { controller, cleanup: null };
  onRender(entry.r.name, { path, query });
  const out = document.getElementById('main');
  if (scrollTop) out.scrollTop = 0;
  try {
    const cleanup = await entry.r.handler({ el: out, params: entry.params, query, signal: controller.signal });
    if (!controller.signal.aborted && typeof cleanup === 'function') current.cleanup = cleanup;
  } catch (err) {
    if (err.name !== 'AbortError') console.error(err);
  }
}

const isStandalone = () => ['standalone', 'fullscreen', 'minimal-ui'].some((m) => window.matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;

/* Di PWA terpasang tidak ada "halaman sebelumnya" milik browser. Susun riwayat sendiri:
   [penjaga] → [Beranda] → [halaman yang dibuka]. Back dari halaman dalam kembali ke Beranda,
   dan Back di Beranda butuh dua kali tekan sebelum benar-benar keluar. */
function seedHistory() {
  if (!isStandalone() || history.state?.deck) return;
  const here = location.pathname + location.search;
  const deep = location.pathname !== '/'; // dihitung SEBELUM URL diganti di bawah
  history.replaceState({ deck: true, guard: true }, '', '/');
  history.pushState({ deck: true }, '', '/');
  if (deep) history.pushState({ deck: true }, '', here);
}

let blockExit = () => false;
/** Daftarkan fungsi yang menjawab "apakah Back tidak boleh menutup aplikasi sekarang?" (mis. saat musik diputar). */
export const setExitBlocker = (fn) => { blockExit = fn; };

let lastGuard = 0;
function guardBack() {
  if (blockExit()) { // musik sedang diputar: menutup aplikasi akan menghentikannya, jadi tetap di Beranda
    toast('Musik masih diputar. Tekan tombol Home agar musik tetap berjalan di latar belakang.', { ms: 3200 });
    history.pushState({ deck: true }, '', '/');
    return;
  }
  const now = Date.now();
  if (now - lastGuard < 2200) { history.back(); return; } // tekan kedua: keluar
  lastGuard = now;
  toast('Tekan kembali sekali lagi untuk keluar', { ms: 2200 });
  history.pushState({ deck: true }, '', '/'); // tetap di Beranda
}

export function startRouter() {
  seedHistory();
  window.addEventListener('popstate', (e) => {
    if (consumePop()) return;
    if (e.state?.guard) { guardBack(); return; }
    resolve(false);
  });
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[data-link]');
    if (!a || a.target === '_blank') return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    e.preventDefault();
    if (url.pathname + url.search !== currentPath()) navigate(url.pathname + url.search);
    else document.getElementById('main').scrollTo({ top: 0, behavior: 'smooth' });
  });
  resolve(true);
}

// Ganti query string tanpa memuat ulang view (dipakai untuk tab dan pencarian).
export function setQuery(params) {
  const q = new URLSearchParams(location.search);
  Object.entries(params).forEach(([k, v]) => (v ? q.set(k, v) : q.delete(k)));
  const s = q.toString();
  history.replaceState({}, '', location.pathname + (s ? `?${s}` : ''));
}
