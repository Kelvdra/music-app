// api.js — pembungkus fetch: JSON, cookie sesi, dan error yang konsisten.
export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

let unauthorizedHandler = () => {};
export const onUnauthorized = (fn) => { unauthorizedHandler = fn; };

export async function api(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Tidak bisa terhubung ke server. Periksa koneksi internetmu.', 0);
  }
  let data = null;
  try { data = await res.json(); } catch { /* respons tanpa body */ }
  if (!res.ok) {
    if (res.status === 401 && data?.code === 'auth_required') unauthorizedHandler();
    throw new ApiError(data?.error || 'Terjadi kesalahan. Coba lagi.', res.status, data);
  }
  return data;
}

export const get = (path, opts) => api(path, opts);
export const post = (path, body = {}, opts) => api(path, { ...opts, method: 'POST', body });
export const patch = (path, body = {}, opts) => api(path, { ...opts, method: 'PATCH', body });
export const del = (path, body, opts) => api(path, { ...opts, method: 'DELETE', body });
