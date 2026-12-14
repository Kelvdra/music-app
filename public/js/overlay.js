// overlay.js — sambungkan overlay (dialog, "Sedang diputar", lirik) dengan riwayat browser,
// supaya tombol Back di HP menutup overlay, bukan meninggalkan halaman atau keluar dari PWA.
const stack = [];
let seq = 0;
let skip = 0;
let release = null;
let chain = Promise.resolve();

/** Antrekan operasi riwayat agar urutan pushState/back() tidak saling menimpa (history.back() itu asinkron). */
export const enqueue = (fn) => { chain = chain.then(fn).catch(() => {}); return chain; };

export function pushOverlay(close) {
  const id = ++seq;
  stack.push({ id, close });
  enqueue(() => history.pushState({ deck: true, overlay: id }, '', location.href));
  return id;
}

/** Dipanggil saat overlay ditutup lewat UI (tombol tutup/Esc), bukan lewat tombol Back. */
export function popOverlayUI(id) {
  const i = stack.findIndex((o) => o.id === id);
  if (i < 0) return;
  stack.splice(i, 1);
  enqueue(() => new Promise((resolve) => {
    if (history.state?.overlay !== id) { resolve(); return; }
    skip += 1; release = resolve;
    history.back();
    setTimeout(() => { if (release === resolve) { skip = Math.max(0, skip - 1); release = null; resolve(); } }, 400);
  }));
}

/** Panggil di awal handler popstate. true = event sudah ditangani overlay. */
export function consumePop() {
  if (skip > 0) { skip -= 1; const r = release; release = null; r?.(); return true; }
  const top = stack.pop();
  if (!top) return false;
  top.close();
  return true;
}
