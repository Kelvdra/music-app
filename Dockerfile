# Deck — personal music player (Python backend + static frontend)
FROM python:3.11-slim

# ffmpeg is required by yt-dlp for audio extraction/remuxing
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend backend
COPY public public

WORKDIR /app/backend
ENV PORT=3000 PYTHONUNBUFFERED=1
EXPOSE 3000

# gunicorn instead of the Flask dev server — handles concurrent
# search/stream requests properly instead of serializing them.
CMD ["gunicorn", "app:app", "-k", "gthread", "-w", "2", "--threads", "8", "-b", "0.0.0.0:3000", "--timeout", "120"]
