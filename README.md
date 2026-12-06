# Learnify AI

A student-focused AI learning workspace: upload study material → get structured topics, teacher-style lessons, quizzes, an AI Tutor, and notes-to-video generation.

Learnify AI uses an **independent multi-provider AI gateway** (Google Gemini, Groq, OpenRouter, or any Custom OpenAI-compatible endpoint) with a deterministic offline fallback — no local Ollama daemon required.

- `frontend/` — React + Vite student interface
- `backend/` — Express server, MongoDB models, auth, multi-provider AI gateway (`backend/lib/local-ai.js`)
- `api/` — the same backend logic, wrapped as Vercel serverless functions
- `video-service/` — Python/FastAPI notes-to-video pipeline (multi-provider AI + offline TTS + MoviePy/FFmpeg)

## Production Deployment (Vercel)

1. **Database:** Create a free MongoDB Atlas cluster and copy the connection string (`MONGODB_URI`).
2. **Vercel Project:** Connected to `Nayanverma001/LEARNIFY-` via `vercel.json` (`services`: `frontend` Vite + `backend` Node/Express). Set these Environment Variables in Vercel:
   - `MONGODB_URI` — your MongoDB Atlas connection string
   - `JWT_SECRET` — a long random secret
   - `FRONTEND_URL` — your Vercel deployment URL (e.g. `https://learnify-ai-rho.vercel.app`)
   - `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY` — at least one AI provider key
   - `VITE_API_URL` — `/api` (same-origin)
3. **Notes-to-video (Optional):** Deploy `video-service/` separately on Render or Railway. Set `VITE_VIDEO_API_URL` in Vercel (and `VIDEO_SERVICE_URL` for backend) to that service's URL.

## Supported uploads

PDF, DOCX, and TXT files up to `MAX_UPLOAD_MB`.
