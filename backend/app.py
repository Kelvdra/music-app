"""app.py — Deck: situs musik sosial (Flask).

  /api/auth/*        daftar, masuk (email / Google), keluar
  /api/me/*          profil sendiri, playlist saya, playlist tersimpan
  /api/playlists/*   buat/ubah/hapus playlist (publik atau private), isi lagu
  /api/users/*       profil publik, follow, followers/following
  /api/discover/*    beranda publik & pencarian playlist/profil
  /api/search|audio  pencarian YouTube & streaming (yt-dlp), lirik

Konfigurasi lewat environment variable — lihat .env.example dan README.md.

CATATAN: streaming ulang konten YouTube ke banyak orang melanggar ToS YouTube dan bisa
melanggar hak cipta. Lihat bagian "Catatan penting" di README sebelum membuka ke publik."""
import html
import os
import re
import secrets
from urllib.parse import urlparse

from flask import Flask, jsonify, request, send_from_directory
from flask.sessions import SecureCookieSessionInterface
from werkzeug.middleware.proxy_fix import ProxyFix

import auth
import db
import media
import social

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(os.path.dirname(BASE_DIR), "public")


def _env_flag(name, default="0"):
    return os.environ.get(name, default).strip().lower() in ("1", "true", "yes", "on")


def _load_secret_key():
    """SECRET_KEY dari env; kalau kosong, dibuat sekali lalu disimpan supaya sesi
    tidak putus setiap restart. Untuk produksi, set SECRET_KEY lewat env."""
    key = os.environ.get("SECRET_KEY")
    if key:
        return key
    path = os.path.join(BASE_DIR, "data", ".secret_key")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return f.read().strip()
    key = secrets.token_hex(32)
    with open(path, "w", encoding="utf-8") as f:
        f.write(key)
    os.chmod(path, 0o600)
    return key


class AutoSecureSessionInterface(SecureCookieSessionInterface):
    """Cookie sesi otomatis `Secure` kalau request-nya HTTPS (termasuk di belakang proxy
    yang diatur lewat TRUST_PROXY=1), tetap jalan di http://localhost saat development."""

    def get_cookie_secure(self, app):
        return request.is_secure


def create_app(config=None):
    app = Flask(__name__, static_folder=None)
    app.config.update(
        SECRET_KEY=_load_secret_key(),
        DATABASE=os.environ.get("DATABASE_PATH") or os.path.join(BASE_DIR, "data", "deck.db"),
        LEGACY_PLAYLISTS_FILE=os.path.join(BASE_DIR, "data", "playlists.json"),
        GOOGLE_CLIENT_ID=os.environ.get("GOOGLE_CLIENT_ID", "").strip(),
        GUEST_PLAYBACK=_env_flag("GUEST_PLAYBACK"),
        ANDROID_APK_URL=os.environ.get("ANDROID_APK_URL", "").strip(),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_NAME="deck_session",
        PERMANENT_SESSION_LIFETIME=60 * 60 * 24 * 30,
        MAX_CONTENT_LENGTH=256 * 1024,
        JSON_SORT_KEYS=False,
    )
    if config:
        app.config.update(config)
    app.session_interface = AutoSecureSessionInterface()
    if _env_flag("TRUST_PROXY"):
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    db.init_db(app)
    for bp in (auth.bp, social.bp, media.bp):
        app.register_blueprint(bp)

    # ---------------------------------------------------------------- keamanan
    @app.before_request
    def block_cross_site_writes():
        """Tolak request tulis dari origin lain (proteksi CSRF untuk API berbasis cookie)."""
        if request.method in ("GET", "HEAD", "OPTIONS") or not request.path.startswith("/api/"):
            return None
        if request.path == "/api/auth/google/redirect":  # dari accounts.google.com; punya pengecekan CSRF sendiri
            return None
        origin = request.headers.get("Origin") or request.headers.get("Referer")
        if origin:
            if urlparse(origin).netloc != request.host:
                return jsonify({"error": "Permintaan ditolak (origin tidak cocok)."}), 403
        elif request.headers.get("Sec-Fetch-Site") == "cross-site":
            return jsonify({"error": "Permintaan ditolak."}), 403
        return None

    csp = "; ".join([
        "default-src 'self'",
        "script-src 'self' https://accounts.google.com/gsi/client",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
        "font-src https://fonts.gstatic.com",
        "img-src 'self' data: https:",
        "media-src 'self'",
        "connect-src 'self' https://accounts.google.com/gsi/",
        "frame-src https://accounts.google.com/gsi/",
        "manifest-src 'self'",
        "base-uri 'self'", "form-action 'self'", "object-src 'none'", "frame-ancestors 'none'",
    ])

    @app.after_request
    def security_headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        resp.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        resp.headers.setdefault("Content-Security-Policy", csp)
        if request.is_secure:
            resp.headers.setdefault("Strict-Transport-Security", "max-age=31536000")
        if request.path.startswith("/api/"):
            resp.headers.setdefault("Cache-Control", "no-store")
        return resp

    @app.errorhandler(413)
    def too_large(_e):
        return jsonify({"error": "Data terlalu besar."}), 413

    @app.get("/.well-known/assetlinks.json")
    def assetlinks():
        """Bukti ke Android bahwa aplikasi Deck (APK bertanda tangan tertentu) boleh membuka situs ini
        layar penuh tanpa bilah alamat. Isi ANDROID_SHA256_FINGERPRINTS dengan sidik jari dari build GitHub."""
        fps = [x.strip().upper() for x in os.environ.get("ANDROID_SHA256_FINGERPRINTS", "").split(",") if x.strip()]
        if not fps:
            return jsonify([])
        resp = jsonify([{
            "relation": ["delegate_permission/common.handle_all_urls"],
            "target": {"namespace": "android_app",
                       "package_name": os.environ.get("ANDROID_APP_ID", "id.my.kelvdra.deck"),
                       "sha256_cert_fingerprints": fps},
        }])
        resp.headers["Cache-Control"] = "public, max-age=300"
        return resp

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok"})

    @app.route("/api/<path:_rest>", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
    def api_not_found(_rest):
        return jsonify({"error": "Endpoint tidak ditemukan."}), 404

    # ---------------------------------------------------------------- frontend
    index_html = os.path.join(PUBLIC_DIR, "index.html")

    def render_index(title=None, description=None, image=None, path=None):
        """index.html + meta Open Graph supaya link playlist/profil punya pratinjau saat dibagikan."""
        with open(index_html, "r", encoding="utf-8") as f:
            page = f.read()
        if title:
            origin = request.host_url.rstrip("/")
            tags = [
                f'<meta property="og:title" content="{html.escape(title, quote=True)}" />',
                f'<meta property="og:description" content="{html.escape(description or "", quote=True)}" />',
                '<meta property="og:type" content="music.playlist" />',
                f'<meta property="og:url" content="{html.escape(origin + (path or request.path), quote=True)}" />',
                '<meta name="twitter:card" content="summary" />',
            ]
            if image:
                tags.append(f'<meta property="og:image" content="{html.escape(image, quote=True)}" />')
            page = page.replace("<!--OG-->", "\n".join(tags))
            page = re.sub(r"<title>.*?</title>", f"<title>{html.escape(title)} · Deck</title>", page, count=1)
        resp = app.response_class(page, mimetype="text/html")
        resp.headers["Cache-Control"] = "no-cache"
        return resp

    def share_meta(path):
        """Meta untuk /playlist/<id> dan /u/<username> — hanya untuk konten publik."""
        con = db._connect(app.config["DATABASE"])
        try:
            m = re.fullmatch(r"playlist/([\w-]{6,40})", path)
            if m:
                row = con.execute(
                    "SELECT p.name, p.description, p.cover, u.display_name, "
                    "(SELECT thumbnail FROM playlist_tracks t WHERE t.playlist_id=p.id AND t.thumbnail<>'' ORDER BY added_at LIMIT 1) AS thumb "
                    "FROM playlists p JOIN users u ON u.id=p.owner_id WHERE p.id=? AND p.visibility='public'", (m.group(1),)).fetchone()
                if row:
                    return row["name"], row["description"] or f"Playlist oleh {row['display_name']} di Deck", row["cover"] or row["thumb"]
            m = re.fullmatch(r"u/([a-zA-Z0-9_.]{3,24})", path)
            if m:
                row = con.execute("SELECT display_name, username, bio, avatar FROM users WHERE username=?", (m.group(1),)).fetchone()
                if row:
                    img = row["avatar"] if row["avatar"].startswith("https://") else None
                    return row["display_name"], row["bio"] or f"@{row['username']} di Deck", img
        finally:
            con.close()
        return None

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_frontend(path):
        full = os.path.normpath(os.path.join(PUBLIC_DIR, path))
        if path and full.startswith(PUBLIC_DIR + os.sep) and os.path.isfile(full):
            resp = send_from_directory(PUBLIC_DIR, path)
            resp.headers["Cache-Control"] = "public, max-age=86400" if path.startswith("icons/") else "no-cache"
            return resp
        if "." in os.path.basename(path):  # file statis yang tidak ada -> 404, bukan halaman utama
            return jsonify({"error": "Tidak ditemukan."}), 404
        meta = share_meta(path)
        return render_index(*(meta or ()), path="/" + path) if meta else render_index()

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 3000))
    print(f"Deck berjalan di http://localhost:{port}")
    app.run(host="0.0.0.0", port=port, debug=False, threaded=True)
