# Learnify AI

A student-focused AI learning workspace: upload study material → get structured topics, teacher-style lessons, quizzes, an AI Tutor, and notes-to-video generation.

Learnify AI uses an **independent multi-provider AI gateway** (Google Gemini, Groq, OpenRouter, or any Custom OpenAI-compatible endpoint) with a deterministic offline fallback — no local Ollama daemon required.

- `frontend/` — React + Vite student interface
- `backend/` — Express server, MongoDB models, auth, multi-provider AI gateway (`backend/lib/local-ai.js`)
- `api/` — the same backend logic, wrapped as Vercel serverless functions
- `video-service/` — Python/FastAPI notes-to-video pipeline (multi-provider AI + offline TTS + MoviePy/FFmpeg)

## Mode 1 — Run locally

**Requirements:** Node.js 20+, Python 3.10+, MongoDB running locally, and FFmpeg. The video service also benefits from `espeak-ng`/`espeak` for spoken narration.

1. **Backend:**
   ```bash
   cp .env.example .env      # add at least one AI key (GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY)
   npm install
   npm start                 # http://localhost:5000
   ```
2. **Frontend** (new terminal):
   ```bash
   cd frontend
   npm install
   echo "VITE_API_URL=http://localhost:5000/api" > .env
   npm run dev               # http://localhost:5173
   ```
3. **Video service** (new terminal):
   ```bash
   cd video-service
   python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   uvicorn server:app --host 0.0.0.0 --port 8000
   ```
   Add `VITE_VIDEO_API_URL=http://localhost:8000` to `frontend/.env` if you want notes-to-video in local dev.

If all AI providers are unreachable or unconfigured and `ENABLE_OFFLINE_FALLBACK=true`, topic extraction, lessons, tutor answers, and video narration fall back to deterministic extraction from the uploaded material.

## Mode 2 — Deploy to Vercel

Vercel can host the frontend + the lightweight API routes (`api/`).

1. **Database:** create a free MongoDB Atlas cluster and grab the connection string.
2. **Deploy this repo to Vercel** (root of repo — `vercel.json` already builds `frontend/` and serves `api/` as functions). Set these Environment Variables in the Vercel project:
   - `MONGODB_URI` — your Atlas connection string
   - `JWT_SECRET` — a long random string
   - `FRONTEND_URL` — your Vercel deployment URL (no trailing slash)
   - `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY` — at least one AI provider key
   - `VITE_API_URL` — `/api` (same-origin, since frontend and api share one Vercel domain)
3. **Notes-to-video:** deploy `video-service/` separately (it needs a real container, not serverless) — Render, Railway, or Fly.io all work with the included `Dockerfile`. Point `VITE_VIDEO_API_URL` at that service's URL, set `FRONTEND_URL` to the Vercel URL, and pass the same AI provider env vars.

## Supported uploads

PDF, DOCX, and TXT files up to `MAX_UPLOAD_MB`.
