# Learnify AI

A focused AI study workspace built for students preparing for school boards, JEE, NEET, UPSC, GATE, and college exams. Upload PDFs, DOCX, or TXT notes and study with:

- **Interactive Whiteboard Lesson Player** (`/demo` with no login required, plus full note-to-lesson generation) featuring KaTeX math, 10 Zod-validated interactive visual components, clickable term definitions, synced captions, browser speech synthesis, and checkpoint quizzes.
- **Bilingual Socratic AI Tutor** supporting **English, Hindi, and Hinglish**, with Topic, Exam Prep, and Homework Hint-Ladder modes, source citations from your uploaded notes, and thumbs up/down feedback.
- **Spaced Repetition & Exam Mode**: SM-2 flashcards (`/review`), weak-topic tracking, study streak counter, Anki CSV export, and timed mock exams (`/exam`) with optional `-0.25` negative marking.
- **Multi-Provider Free-Tier AI Gateway**: Prioritizes Groq, Google Gemini, OpenRouter, or custom OpenAI-compatible endpoints with a 60s circuit breaker, 7-day MongoDB prompt cache, and transparent "Basic mode" fallback.

## Architecture

- `frontend/` — React + Vite + KaTeX + Math.js + DOMPurify student UI
- `backend/` — Express 5 server, Mongoose models, JWT auth, MongoDB rate limiting & daily quota (`30` AI calls/day), Sentry error forwarder
- `api/` — Serverless-compatible route handlers shared with `backend/server.js`
- `video-service/` — Optional FastAPI notes-to-video & safe SymPy math service (`safe_math.py` + `X-Internal-Key`)

## Local Development

```bash
# 1. Install root & frontend dependencies
npm install
npm --prefix frontend install

# 2. Run backend tests
npm test

# 3. Start backend (requires .env with MONGODB_URI and JWT_SECRET)
npm start

# 4. Start frontend dev server
npm --prefix frontend run dev
```

## Production Deployment (Vercel)

Configured via `vercel.json` (`services`: `frontend` Vite + `backend/server.js`).

Required environment variables:
- `MONGODB_URI` — MongoDB Atlas connection string
- `JWT_SECRET` — Random 32+ byte secret
- `FRONTEND_URL` — e.g. `https://learnify-ai-rho.vercel.app`
- `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY` — At least one free-tier AI key
- `INTERNAL_API_KEY` — Shared secret for `video-service` (`X-Internal-Key`)
- `SENTRY_DSN` *(optional)* — Enables lightweight backend error reporting

## Security & Privacy

- All math parsing in `video-service/` uses `safe_math.py` (no `eval`/`exec` of LLM code).
- Quiz and exam endpoints strip `answerIndex` before sending questions to the client and grade server-side.
- Users can permanently delete their account and all study data via `DELETE /api/account` or `/privacy`.
