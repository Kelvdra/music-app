// views/settings.js — pengaturan akun: profil, kata sandi, keluar, hapus akun.
import { del, patch, post } from '../api.js';
import { confirmDialog, openModal } from '../modals.js';
import { navigate } from '../router.js';
import { setUser, state } from '../store.js';
import { $, $$, avatar, html, icon, loginPrompt, profileHref, safeImg, setHTML, toast } from '../ui.js';

const EMOJIS = ['🎧', '🎵', '🎸', '🥁', '🎹', '🎤', '🪩', '🌙', '🔥', '🌿', '🐱', '🦊', '🐼', '🚀'];

export async function logout() {
  try { await post('/api/auth/logout'); } catch { /* sesi tetap dibersihkan di sisi klien */ }
  setUser(null);
  toast('Kamu sudah keluar');
  navigate('/', { replace: true });
}

export default async function settingsView({ el }) {
  document.title = 'Pengaturan · Deck';
  if (!state.user) { setHTML(el, html`<div class="page">${loginPrompt('Masuk untuk mengubah profil dan pengaturan akun.', '/settings')}</div>`); return; }
  let u = state.user;
  let avatarValue = u.avatar;

  const paintAvatarPreview = () => setHTML($('#avPreview', el), avatar({ ...u, avatar: avatarValue }, 88));

  setHTML(el, html`
    <div class="page page--narrow">
      <header class="page__head"><h1>Pengaturan</h1></header>

      <section class="panel">
        <h2>Profil</h2>
        <p class="panel__sub">Ini yang dilihat orang lain di <a href="${profileHref(u.username)}" data-link>halaman profilmu</a>.</p>
        <form class="form" id="profileForm" novalidate>
          <div class="field"><span>Foto profil</span>
            <div class="avpick">
              <span id="avPreview"></span>
              <div class="avpick__opts">
                <div class="emojis" role="group" aria-label="Pilih emoji">${EMOJIS.map((e) => html`<button type="button" class="emojis__btn" data-emoji="${e}" aria-label="Emoji ${e}">${e}</button>`)}</div>
                <input name="avatarUrl" type="url" inputmode="url" placeholder="atau tempel URL gambar (https://…)" value="${safeImg(u.avatar)}" autocomplete="off" />
                <button type="button" class="linklike" id="avClear">Hapus foto (pakai inisial)</button>
              </div>
            </div>
          </div>
          <label class="field"><span>Nama tampilan</span><input name="displayName" maxlength="40" required value="${u.displayName}" autocomplete="name" /></label>
          <label class="field"><span>Username</span><span class="field__prefix"><i>@</i><input name="username" maxlength="24" required value="${u.username}" autocomplete="username" spellcheck="false" autocapitalize="none" /></span>
            <small>3–24 karakter: huruf kecil, angka, titik, atau garis bawah. Mengubahnya mengganti alamat profilmu.</small></label>
          <label class="field"><span>Bio</span><textarea name="bio" maxlength="160" rows="2" placeholder="Ceritakan selera musikmu">${u.bio}</textarea></label>
          <label class="field"><span>Email</span><input value="${u.email}" disabled /></label>
          <p class="form-error" role="alert" id="profErr" hidden></p>
          <div><button class="btn btn--primary" type="submit">Simpan perubahan</button></div>
        </form>
      </section>

      <section class="panel">
        <h2>Kata sandi</h2>
        <p class="panel__sub">${u.hasPassword ? 'Ganti kata sandi yang kamu pakai untuk masuk dengan email.' : u.googleLinked ? 'Akunmu masuk lewat Google. Kamu bisa menambahkan kata sandi agar bisa masuk dengan email juga.' : ''}</p>
        <form class="form" id="pwForm" novalidate>
          ${u.hasPassword ? html`<label class="field"><span>Kata sandi saat ini</span><input name="current" type="password" autocomplete="current-password" required /></label>` : ''}
          <label class="field"><span>Kata sandi baru</span><input name="next" type="password" autocomplete="new-password" minlength="8" required placeholder="Minimal 8 karakter" /></label>
          <p class="form-error" role="alert" id="pwErr" hidden></p>
          <div><button class="btn btn--outline" type="submit">${u.hasPassword ? 'Ganti kata sandi' : 'Tambah kata sandi'}</button></div>
        </form>
      </section>

      <section class="panel">
        <h2>Akun</h2>
        <div class="panel__row"><div><b>Keluar</b><small>Akhiri sesi di perangkat ini.</small></div><button type="button" class="btn btn--outline" id="logoutBtn">${icon('logout')}Keluar</button></div>
        <div class="panel__row"><div><b>Hapus akun</b><small>Menghapus profil, semua playlist, dan daftar pengikutmu secara permanen.</small></div><button type="button" class="btn btn--danger-ghost" id="deleteBtn">${icon('trash')}Hapus akun</button></div>
      </section>
    </div>`);
  paintAvatarPreview();

  const form = $('#profileForm', el);
  const err = $('#profErr', el);
  const showErr = (m) => { err.textContent = m; err.hidden = !m; };
  $$('[data-emoji]', el).forEach((b) => b.addEventListener('click', () => { avatarValue = b.dataset.emoji; form.avatarUrl.value = ''; paintAvatarPreview(); }));
  form.avatarUrl.addEventListener('input', () => { const v = form.avatarUrl.value.trim(); avatarValue = v.startsWith('https://') ? v : avatarValue; paintAvatarPreview(); });
  $('#avClear', el).addEventListener('click', () => { avatarValue = ''; form.avatarUrl.value = ''; paintAvatarPreview(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault(); showErr('');
    const btn = $('[type=submit]', form); btn.disabled = true;
    try {
      const { user } = await patch('/api/me/profile', { displayName: form.displayName.value, username: form.username.value, bio: form.bio.value, avatar: avatarValue });
      u = user; setUser(user);
      toast('Profil diperbarui', { type: 'success' });
    } catch (ex) { showErr(ex.message); }
    btn.disabled = false;
  });

  const pwForm = $('#pwForm', el);
  const pwErr = $('#pwErr', el);
  pwForm.addEventListener('submit', async (e) => {
    e.preventDefault(); pwErr.hidden = true;
    const btn = $('[type=submit]', pwForm); btn.disabled = true;
    try {
      const { user } = await post('/api/auth/password', { currentPassword: pwForm.current?.value || '', newPassword: pwForm.next.value });
      u = user; setUser(user); pwForm.reset();
      toast('Kata sandi diperbarui', { type: 'success' });
      settingsView({ el });
    } catch (ex) { pwErr.textContent = ex.message; pwErr.hidden = false; }
    btn.disabled = false;
  });

  $('#logoutBtn', el).addEventListener('click', logout);
  $('#deleteBtn', el).addEventListener('click', async () => {
    const ok = await confirmDialog({ title: 'Hapus akun?', text: 'Semua playlist dan data profilmu akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.', confirmLabel: 'Lanjutkan', danger: true });
    if (!ok) return;
    openModal({
      title: 'Konfirmasi hapus akun',
      className: 'modal__card--sm',
      content: html`<form class="form" novalidate>
        <label class="field"><span>${u.hasPassword ? 'Masukkan kata sandimu' : `Ketik username kamu (${u.username})`}</span>
        <input name="proof" ${u.hasPassword ? 'type="password" autocomplete="current-password"' : 'autocomplete="off"'} required autofocus /></label>
        <p class="form-error" role="alert" data-err hidden></p>
        <div class="modal__actions"><button type="button" class="btn btn--outline" data-close>Batal</button><button class="btn btn--danger" type="submit">Hapus akun saya</button></div></form>`,
      onMount: (overlay, close) => {
        const f = $('form', overlay);
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            await del('/api/me', u.hasPassword ? { password: f.proof.value } : { confirm: f.proof.value });
            close(); setUser(null); toast('Akunmu sudah dihapus'); navigate('/', { replace: true });
          } catch (ex) { const n = $('[data-err]', f); n.textContent = ex.message; n.hidden = false; }
        });
      },
    });
  });
}
