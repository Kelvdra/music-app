# Deck — situs musik sosial

Cari lagu, susun playlist **publik atau private**, lihat profil dan playlist publik orang lain, ikuti akun,
dan simpan playlist favorit — mirip Spotify, ringan, tanpa build step.

- **Backend:** Python (Flask) + SQLite. Audio lewat `yt-dlp`.
- **Frontend:** HTML/CSS/JS modular (ES modules), responsif desktop & mobile, bisa dipasang sebagai PWA.
- **Akun:** daftar/masuk dengan email + kata sandi, atau **Google Sign-In**.

## Catatan penting (baca dulu)

- **Hukum & ToS.** Memutar ulang audio YouTube ke banyak orang lewat server sendiri melanggar ToS YouTube dan
  bisa melanggar hak cipta. Dengan akun dan playlist publik, risikonya naik. Karena itu pencarian dan pemutaran
  **hanya untuk pengguna yang sudah masuk** (`GUEST_PLAYBACK=0`). Itu mengurangi risiko, bukan menghilangkannya.
  Keputusan membuka ini ke publik ada di kamu.
- **Email tidak diverifikasi.** Belum ada kirim email (verifikasi / lupa kata sandi). Untuk produksi serius,
  tambahkan SMTP + alur reset kata sandi. Mitigasi yang sudah ada: saat akun email ditautkan ke Google,
  kata sandi lamanya dihapus (mencegah pembajakan lewat pendaftaran email orang lain).
- **Rate limit** (login, daftar, pencarian) disimpan di memori per worker — cukup untuk skala kecil;
  pakai Redis/ nginx rate limiting kalau trafik besar.

## Fitur

| Area | Isi |
|---|---|
| Akun | Daftar/masuk email, Google Sign-In, ubah profil (nama, username, bio, avatar), ganti/atur kata sandi, hapus akun |
| Playlist | Buat/ubah/hapus, **publik** atau **private**, deskripsi, sampul (mosaik otomatis atau pilihan sendiri), urutkan lagu |
| Sosial | Profil publik `/u/<username>`, ikuti/berhenti ikuti, daftar pengikut & mengikuti, simpan playlist orang lain |
| Temukan | Beranda (populer, terbaru, dari yang diikuti, profil untuk diikuti), pencarian playlist & profil |
| Pemutar | Antrean, acak, ulangi, lirik (lrclib), layar "Sedang diputar", kontrol layar kunci (Media Session) |
| Privasi | Playlist private **tidak pernah** muncul di pencarian/profil/API untuk orang lain (dijawab 404) |
| Berbagi | Link `/playlist/<id>` & `/u/<username>` punya pratinjau Open Graph untuk konten publik |

## Menjalankan

### 1. Siapkan konfigurasi

```bash
cp .env.example .env
python3 -c "import secrets; print(secrets.token_hex(32))"   # tempel ke SECRET_KEY di .env
```

### 2. Login Google (opsional tapi disarankan)

1. [Google Cloud Console](https://console.cloud.google.com/) → *APIs & Services* → *Credentials* → **Create credentials → OAuth client ID** → *Web application*.
2. **Authorized JavaScript origins**: tambahkan `http://localhost:3000` dan domain produksimu (`https://…`).
3. Salin *Client ID* ke `GOOGLE_CLIENT_ID` di `.env`. (Tidak perlu client secret.)

Tanpa `GOOGLE_CLIENT_ID`, tombol Google otomatis disembunyikan dan login email tetap jalan.

### 3. Pilih cara menjalankan

**Docker (disarankan)**
```bash
docker compose up -d --build
```

**PM2**
```bash
cd backend && python3 -m venv venv && source venv/bin/activate && pip install -r requirements.txt && deactivate && cd ..
export $(grep -v '^#' .env | xargs) && pm2 start ecosystem.config.js && pm2 save
```

**Manual (development)**
```bash
cd backend && python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
export $(grep -v '^#' ../.env | xargs)   # atau set SECRET_KEY dll. manual
python3 app.py
```
Buka `http://localhost:3000`. Butuh `ffmpeg` terpasang (sudah ada di image Docker).

### Di belakang HTTPS / Cloudflare Tunnel / nginx
Set `TRUST_PROXY=1` agar IP asli (untuk rate limit) dan skema HTTPS terbaca benar. Cookie sesi otomatis
ditandai `Secure` saat request HTTPS. Pastikan origin HTTPS-mu didaftarkan di Google OAuth.

## Memindahkan playlist versi lama

Versi sebelumnya menyimpan playlist per-browser di `backend/data/playlists.json`. Saat kamu **masuk dari browser
yang sama**, Deck otomatis memindahkan playlist browser itu ke akunmu sebagai **private** (sekali saja, lalu
dihapus dari file lama). Browser lain? Buka dan masuk dari sana. Bucket `legacy` tidak bisa diklaim otomatis —
isi file JSON-nya bisa kamu pindahkan manual.

## Aplikasi Android (build lewat GitHub tag)

Aplikasi Android adalah **Trusted Web Activity (TWA)**: APK kecil yang membuka situsmu layar penuh lewat Chrome, tanpa
bilah alamat. Website tetap ada dan tetap satu-satunya sumber isi: **ubah situs → semua pengguna (web & aplikasi) langsung
dapat versi baru, tanpa rilis APK ulang.** Rilis APK baru hanya perlu kalau mengubah ikon, nama, atau domain.
Perilaku pemutar, tombol Back, dan musik di latar belakang sama dengan PWA di Chrome. Kode ada di `android/`.

**Syarat:** Android 8.0+ dan Chrome terpasang (hampir semua HP sudah). iOS tidak dicakup (pakai "Add to Home Screen").

### Sekali setup

1. **Push repo ke GitHub** (folder `.github/workflows/android-release.yml` ikut terbawa).
2. **Buat kunci penandatangan** (sekali seumur aplikasi — *simpan filenya dan kata sandinya*, kalau hilang update tidak bisa dipasang di atas versi lama):
   ```bash
   keytool -genkeypair -v -keystore deck-release.keystore -alias deck -keyalg RSA -keysize 2048 -validity 10000
   base64 -w0 deck-release.keystore        # salin hasilnya (satu baris panjang)
   ```
3. **Isi 4 secret** di GitHub: *Settings → Secrets and variables → Actions → New repository secret*

   | Secret | Isi |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | hasil `base64 -w0` di atas |
   | `ANDROID_KEYSTORE_PASSWORD` | kata sandi keystore |
   | `ANDROID_KEY_ALIAS` | `deck` (sesuai `-alias`) |
   | `ANDROID_KEY_PASSWORD` | kata sandi kunci (biasanya sama dengan keystore) |

   Domain dan nama paket default-nya `music.kelvdra.my.id` dan `id.my.kelvdra.deck`. Untuk mengganti, buat *Repository
   variables* `APP_HOST` dan `APP_ID` (tab Variables) — atau ubah baris `env:` di workflow.

### Setiap rilis

```bash
git tag v1.0.0
git push origin v1.0.0
```
GitHub Actions membangun APK + AAB dan menaruhnya di **Releases** (`deck-1.0.0.apk`). Naikkan versi tiap rilis (`v1.0.1`, dst.).

### Setelah build pertama (agar tanpa bilah alamat & link terbuka di aplikasi)

1. Buka job Actions yang selesai → ringkasan menampilkan **SHA-256 sertifikat**.
2. Di server, isi `.env`: `ANDROID_SHA256_FINGERPRINTS=<nilai itu>` (dan `ANDROID_APP_ID` kalau diubah), lalu restart.
3. Cek `https://DOMAINMU/.well-known/assetlinks.json` — harus berisi fingerprint tadi.
4. Hapus aplikasi lalu pasang ulang APK-nya (verifikasi dilakukan saat pemasangan). Bilah alamat hilang.
5. Opsional: isi `ANDROID_APK_URL=https://github.com/USER/REPO/releases/latest` agar muncul menu **Unduh aplikasi Android** di situs.

### Login Google di aplikasi
Di aplikasi, tombol Google memakai mode *redirect* (popup tidak andal di TWA). Tambahkan satu URL lagi di Google Cloud
Console → Credentials → OAuth client → **Authorized redirect URIs**:
`https://DOMAINMU/api/auth/google/redirect`. Di website biasa tidak ada yang berubah (tetap popup).

### Logo
Sumber logo: `public/icons/logo.svg`. Mengubah warna/bentuk: edit `branding/make_icons.py`, jalankan
(`pip install playwright && playwright install chromium && python3 branding/make_icons.py`) — PNG situs dan ikon adaptif
Android dibuat ulang sekaligus.

## Struktur

```
backend/
  app.py            # factory Flask, keamanan (CSRF origin check, CSP, header), serve frontend + OG meta
  auth.py           # daftar/masuk/Google/profil sendiri/hapus akun
  social.py         # playlist, profil publik, follow, simpan, discover & pencarian
  media.py          # pencarian YouTube, proxy audio, lirik (wajib login)
  db.py             # skema SQLite
  ratelimit.py
  ytdlp_helper.py
  tests/test_api.py # tes API end-to-end:  python3 backend/tests/test_api.py
public/
  index.html  style.css  sw.js  manifest.json  icons/
  js/  main.js router.js api.js store.js ui.js modals.js player.js
  js/views/  home search library playlist profile settings auth tracklist
```

## API ringkas

`POST /api/auth/{register,login,google,logout,password}` · `GET /api/auth/me` · `PATCH /api/me/profile` · `DELETE /api/me`
`GET /api/me/playlists` · `GET /api/me/saved` · `POST /api/playlists` · `GET|PATCH|DELETE /api/playlists/<id>`
`POST|DELETE /api/playlists/<id>/tracks[/<video_id>]` · `POST|DELETE /api/playlists/<id>/save`
`GET /api/users/<username>[/playlists|/followers|/following]` · `POST|DELETE /api/users/<username>/follow`
`GET /api/discover/home` · `GET /api/discover/search?q=` · `GET /api/search?q=` · `GET /api/audio/<id>` · `GET /api/lyrics`

## Keamanan yang sudah diterapkan

Kata sandi di-hash (scrypt), cookie sesi `HttpOnly` + `SameSite=Lax` + `Secure` otomatis di HTTPS, pengecekan
`Origin` untuk semua request tulis (anti-CSRF), token Google diverifikasi tanda tangan/audience-nya di server,
rate limit login/daftar, semua query SQL berparameter (pencarian meng-escape `%`/`_`), semua teks di UI di-escape
otomatis, URL gambar dibatasi `https://`, dan header CSP/HSTS/`nosniff`.

## Troubleshooting

- **Lagu tidak bisa diputar / "Sign in to confirm you're not a bot"** → `pip install -U "yt-dlp[default]"`, atau pakai
  `backend/cookies.txt` (jangan di-commit). Diagnosa: buka `/api/debug/stream/<id_video>` saat sudah masuk.
- **Tombol Google tidak muncul / error "origin not allowed"** → cek `GOOGLE_CLIENT_ID` dan *Authorized JavaScript origins*.
- **Harus login ulang setiap restart** → set `SECRET_KEY` tetap (kalau kosong, kunci dibuat dan disimpan di `backend/data/.secret_key`).
- **Update frontend tapi tampilan lama** → naikkan `VERSION` di `public/sw.js`.

- **Aplikasi Android menampilkan bilah alamat** → `assetlinks.json` belum cocok. Cek langkah "Setelah build pertama" (fingerprint, nama paket, pasang ulang APK).
- **Build GitHub gagal "Secret belum diisi"** → isi 4 secret di atas.
