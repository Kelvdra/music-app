// views/auth.js — halaman masuk / daftar (email + Google).
import { post } from '../api.js';
import { navigate } from '../router.js';
import { refreshPlaylists, setUser, state } from '../store.js';
import { $, html, icon, setHTML, toast } from '../ui.js';

let gsiPromise = null;
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiPromise) {
    gsiPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true; s.defer = true;
      s.onload = resolve; s.onerror = () => { gsiPromise = null; reject(new Error('gsi')); };
      document.head.appendChild(s);
    });
  }
  return gsiPromise;
}

const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/login') && !n.startsWith('/register') ? n : '/');

export async function afterLogin(user, next) {
  setUser(user);
  await refreshPlaylists();
  window.dispatchEvent(new CustomEvent('deck:login'));
  navigate(safeNext(next), { replace: true });
}

export default async function authView({ el, query }, mode) {
  if (state.user) { navigate(safeNext(query.next), { replace: true }); return; }
  const isRegister = mode === 'register';
  const next = query.next || '';
  const nextQ = next ? `?next=${encodeURIComponent(next)}` : '';
  document.title = `${isRegister ? 'Daftar' : 'Masuk'} · Deck`;
  const hasGoogle = !!state.config.googleClientId;

  setHTML(el, html`
    <div class="auth">
      <aside class="auth__art" aria-hidden="true">
        <div class="auth__art-inner">
          <span class="brand__mark brand__mark--lg"><svg viewBox="0 0 100 100" fill="currentColor"><polygon points="37.5,29 78,17 78,29 37.5,41"/><rect x="37.5" y="29" width="4.5" height="43"/><rect x="73.5" y="17" width="4.5" height="47"/><ellipse cx="31" cy="75" rx="11" ry="8" transform="rotate(-20 31 75)"/><ellipse cx="67" cy="67" rx="11" ry="8" transform="rotate(-20 67 67)"/></svg></span>
          <h2>Musik yang kamu suka, dalam playlist yang bisa dibagikan.</h2>
          <p>Susun playlist publik atau private, temukan playlist orang lain, dan lihat apa yang mereka dengarkan.</p>
        </div>
      </aside>
      <section class="auth__panel">
        <div class="auth__card">
          <h1>${isRegister ? 'Buat akun Deck' : 'Masuk ke Deck'}</h1>
          <p class="auth__sub">${isRegister ? 'Gratis. Cukup email dan kata sandi.' : 'Selamat datang kembali.'}</p>

          ${hasGoogle ? html`<div class="auth__google"><div id="gsiBtn" class="gsi" aria-live="polite"></div></div><div class="auth__or"><span>atau pakai email</span></div>` : ''}

          <form class="form" id="authForm" novalidate>
            ${isRegister ? html`<label class="field"><span>Nama tampilan</span><input name="displayName" maxlength="40" autocomplete="name" placeholder="Nama yang dilihat orang lain" /></label>` : ''}
            <label class="field"><span>Email</span><input name="email" type="email" inputmode="email" autocomplete="email" required placeholder="kamu@contoh.com" /></label>
            <label class="field"><span>Kata sandi</span>
              <span class="field__pw"><input name="password" type="password" autocomplete="${isRegister ? 'new-password' : 'current-password'}" required minlength="${isRegister ? 8 : 1}" placeholder="${isRegister ? 'Minimal 8 karakter' : 'Kata sandimu'}" />
              <button type="button" class="icon-btn" id="togglePw" aria-label="Tampilkan kata sandi">${icon('eye')}</button></span>
            </label>
            <p class="form-error" role="alert" id="authError" hidden></p>
            <button class="btn btn--primary btn--block btn--lg" type="submit">${isRegister ? 'Daftar' : 'Masuk'}</button>
          </form>

          <p class="auth__switch">${isRegister
            ? html`Sudah punya akun? <a href="/login${nextQ}" data-link>Masuk</a>`
            : html`Belum punya akun? <a href="/register${nextQ}" data-link>Daftar gratis</a>`}</p>
          ${isRegister ? html`<p class="auth__legal">Dengan mendaftar, kamu setuju memakai Deck secara wajar. Playlist baru bersifat <b>private</b> sampai kamu mengubahnya jadi publik.</p>` : ''}
        </div>
      </section>
    </div>`);

  const form = $('#authForm', el);
  const errBox = $('#authError', el);
  const showErr = (m) => { errBox.textContent = m; errBox.hidden = !m; };
  if (query.error === 'google') showErr('Login Google gagal. Coba lagi, atau masuk dengan email.');
  $('#togglePw', el).addEventListener('click', (e) => {
    const shown = form.password.type === 'text';
    form.password.type = shown ? 'password' : 'text';
    e.currentTarget.innerHTML = icon(shown ? 'eye' : 'eyeOff').s;
    e.currentTarget.setAttribute('aria-label', shown ? 'Tampilkan kata sandi' : 'Sembunyikan kata sandi');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showErr('');
    const email = form.email.value.trim();
    const password = form.password.value;
    if (!email || !password) { showErr('Isi email dan kata sandi dulu.'); return; }
    if (isRegister && password.length < 8) { showErr('Kata sandi minimal 8 karakter.'); form.password.focus(); return; }
    const btn = $('[type=submit]', form);
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Tunggu sebentar…';
    try {
      const { user } = await post(isRegister ? '/api/auth/register' : '/api/auth/login',
        isRegister ? { email, password, displayName: form.displayName.value } : { email, password });
      toast(isRegister ? 'Akunmu sudah jadi. Selamat datang!' : `Halo lagi, ${user.displayName}!`, { type: 'success' });
      await afterLogin(user, next);
    } catch (err) {
      showErr(err.message);
      btn.disabled = false; btn.textContent = label;
    }
  });

  if (hasGoogle) {
    try {
      await loadGoogle();
      // Di aplikasi Android (TWA) popup tidak andal, jadi pakai mode redirect: Google mem-POST ke server kita.
      // Syaratnya URL di bawah ini terdaftar di "Authorized redirect URIs" pada OAuth client (lihat README).
      const native = sessionStorage.getItem('deck:twa') === '1';
      window.google.accounts.id.initialize(native ? {
        client_id: state.config.googleClientId,
        ux_mode: 'redirect',
        login_uri: `${location.origin}/api/auth/google/redirect`,
        auto_select: false,
      } : {
        client_id: state.config.googleClientId,
        ux_mode: 'popup',
        auto_select: false,
        callback: async ({ credential }) => {
          try { const { user } = await post('/api/auth/google', { credential }); await afterLogin(user, next); }
          catch (err) { showErr(err.message); }
        },
      });
      const holder = $('#gsiBtn', el);
      if (holder) window.google.accounts.id.renderButton(holder, {
        type: 'standard', theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', logo_alignment: 'left',
        width: Math.min(360, holder.parentElement.clientWidth || 320), locale: 'id',
      });
    } catch {
      const holder = $('#gsiBtn', el);
      if (holder) holder.innerHTML = '<p class="form-hint">Tombol Google gagal dimuat. Periksa koneksimu atau pakai email.</p>';
    }
  }
  form.email.focus({ preventScroll: true });
}
