// PM2 untuk Deck: backend Python lewat gunicorn (port 3000).
// Variabel rahasia (SECRET_KEY, GOOGLE_CLIENT_ID, TRUST_PROXY) sebaiknya diekspor di shell/ file .env
// sebelum `pm2 start`, atau ditaruh di blok env di bawah (jangan di-commit).
//
//   pm2 start ecosystem.config.js && pm2 save && pm2 logs deck-music
module.exports = {
  apps: [
    {
      name: "deck-music",
      cwd: "./backend",
      script: "venv/bin/gunicorn",
      args: "app:app -k gthread -w 2 --threads 8 -b 127.0.0.1:3000 --timeout 120",
      interpreter: "none",
      env: {
        SECRET_KEY: process.env.SECRET_KEY || "",
        GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",
        TRUST_PROXY: process.env.TRUST_PROXY || "1",
        GUEST_PLAYBACK: process.env.GUEST_PLAYBACK || "0",
        ANDROID_APP_ID: process.env.ANDROID_APP_ID || "id.my.kelvdra.deck",
        ANDROID_SHA256_FINGERPRINTS: process.env.ANDROID_SHA256_FINGERPRINTS || "",
        ANDROID_APK_URL: process.env.ANDROID_APK_URL || "",
      },
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
    },
  ],
};
