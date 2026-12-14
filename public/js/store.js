// store.js — state global kecil: akun yang sedang masuk, konfigurasi server, playlist milik sendiri.
import { get } from './api.js';

export const state = {
  user: null,
  config: { googleClientId: '', guestPlayback: false },
  playlists: [], // playlist milik sendiri (ringkas)
};

const listeners = new Set();
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const emit = (what) => listeners.forEach((fn) => fn(what));

export async function loadConfig() {
  try { state.config = { ...state.config, ...(await get('/api/config')) }; } catch { /* pakai default */ }
}

export async function loadSession() {
  try { state.user = (await get('/api/auth/me')).user; } catch { state.user = null; }
  if (state.user) await refreshPlaylists(); else state.playlists = [];
  emit('user');
}

export function setUser(user) {
  state.user = user;
  if (!user) state.playlists = [];
  emit('user');
}

export async function refreshPlaylists() {
  if (!state.user) { state.playlists = []; return; }
  try { state.playlists = (await get('/api/me/playlists')).playlists; } catch { /* biarkan yang lama */ }
  emit('playlists');
}

// Kunci localStorage dipisah per akun supaya riwayat tidak tercampur di perangkat bersama.
export const userKey = (name) => `deck:${state.user?.username || 'guest'}:${name}`;

export function readJSON(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}
export function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* penyimpanan penuh/dimatikan */ }
}
