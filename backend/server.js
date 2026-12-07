import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import { getAIProviderStatus } from "./lib/local-ai.js";
import { createDailyQuotaLimiter, createRateLimiter } from "./lib/rate-limit.js";
import { captureException } from "./lib/sentry.js";

import registerHandler from "../api/auth/register.js";
import loginHandler from "../api/auth/login.js";
import logoutHandler from "../api/auth/logout.js";
import materialsHandler from "../api/materials/index.js";
import materialByIdHandler from "../api/materials/[id].js";
import uploadMaterialHandler from "../api/materials/upload.js";
import researchMaterialHandler from "../api/materials/research.js";
import generateLessonHandler from "../api/lessons/generate.js";
import lessonByIdHandler from "../api/lessons/[id].js";
import progressHandler from "../api/progress/index.js";
import generateQuizHandler from "../api/quiz/generate.js";
import submitQuizHandler from "../api/quiz/submit.js";
import tutorHandler from "../api/tutor/ask.js";
import tutorFeedbackHandler from "../api/tutor/feedback.js";
import {
  createVideoJobProxy,
  getVideoJobStatusProxy,
  streamVideoProxy,
} from "../api/video/jobs.js";
import videoScriptHandler from "../api/video/script.js";
import ttsProxyHandler from "../api/video/tts.js";
import { getReviewOverview, reviewFlashcard } from "../api/study/flashcards.js";
import { generateExam, submitExam } from "../api/study/exam.js";
import deleteAccountHandler from "../api/account/delete.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (req.secure || req.headers["x-forwarded-proto"] === "https") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});

// FRONTEND_URL supports one or more comma-separated origins, e.g.
// "https://learnify-ai.vercel.app,https://learnify.app". Trailing slashes
// are stripped because "https://site.com/" !== "https://site.com" as far
// as the browser's Origin header / CORS matching is concerned — a trailing
// slash left in the env var is a very common cause of registration/login
// silently failing in production with no visible error beyond "Network
// Error" in the browser console.
process.on("unhandledRejection", (reason) => {
  console.error("⚠️  Unhandled Rejection:", reason);
  if (!process.env.VERCEL) process.exit(1);
});

process.on("uncaughtException", (err) => {
  console.error("⚠️  Uncaught Exception:", err);
  if (!process.env.VERCEL) process.exit(1);
});

const defaultDevOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

const allowedOrigins = [
  ...new Set([
    ...defaultDevOrigins,
    ...(process.env.FRONTEND_URL || "")
      .split(",")
      .map((o) => o.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  ]),
];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, "");
      if (allowedOrigins.includes(normalized) || allowedOrigins.includes("*")) return callback(null, true);
      // In non-Vercel local dev, allow localhost / 127.0.0.1 origins
      if (!process.env.VERCEL && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized)) {
        return callback(null, true);
      }
      console.warn(`⚠️  Blocked CORS request from origin: ${origin}`);
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

// Basic health checks
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Learnify AI Backend is running 🚀",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Learnify AI API is working",
    databaseConfigured: Boolean(process.env.MONGODB_URI),
    aiProviders: getAIProviderStatus(),
    offlineFallbackEnabled:
      !["0", "false", "no", "off"].includes(
        String(process.env.ENABLE_OFFLINE_FALLBACK ?? "true").toLowerCase()
      ),
  });
});

// Adapter for the existing Vercel-style handlers.
// The same handlers can therefore run on Render/Express.
const runHandler = (handler, mapQuery) => async (req, res, next) => {
  try {
    if (mapQuery) mapQuery(req);
    await handler(req, res);
  } catch (error) {
    next(error);
  }
};

const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  keyPrefix: "api",
});
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  keyPrefix: "auth",
  message: "Too many authentication attempts. Please try again in 15 minutes.",
});
const aiLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 40,
  keyPrefix: "ai",
  message: "Too many AI/upload requests. Please wait a few minutes and try again.",
});
const dailyQuotaLimiter = createDailyQuotaLimiter();

app.use("/api", apiLimiter);

// Authentication
app.all("/api/auth/register", authLimiter, runHandler(registerHandler));
app.all("/api/auth/login", authLimiter, runHandler(loginHandler));
app.all("/api/auth/logout", runHandler(logoutHandler));

// Materials
app.all("/api/materials", runHandler(materialsHandler));
app.all(
  "/api/materials/upload",
  aiLimiter,
  dailyQuotaLimiter,
  runHandler(uploadMaterialHandler)
);
app.all(
  "/api/materials/research",
  aiLimiter,
  dailyQuotaLimiter,
  runHandler(researchMaterialHandler)
);
app.all(
  "/api/materials/:id",
  runHandler(materialByIdHandler, (req) => {
    req.query.id = req.params.id;
  })
);

// Lessons
app.all(
  "/api/lessons/generate",
  aiLimiter,
  dailyQuotaLimiter,
  runHandler(generateLessonHandler)
);
app.all(
  "/api/lessons/:id",
  runHandler(lessonByIdHandler, (req) => {
    req.query.id = req.params.id;
  })
);

// Progress
app.all("/api/progress", runHandler(progressHandler));

// Quiz
app.all(
  "/api/quiz/generate",
  runHandler(generateQuizHandler)
);
app.all("/api/quiz/submit", runHandler(submitQuizHandler));

// AI Tutor
app.all("/api/tutor/ask", aiLimiter, dailyQuotaLimiter, runHandler(tutorHandler));
app.post("/api/tutor/feedback", runHandler(tutorFeedbackHandler));

// Video Script (Cached Browser Whiteboard Player) & Optional MP4 Proxy
app.post("/api/video/script", aiLimiter, dailyQuotaLimiter, runHandler(videoScriptHandler));
app.post("/api/video/tts", runHandler(ttsProxyHandler));
app.post("/api/video/jobs", aiLimiter, dailyQuotaLimiter, runHandler(createVideoJobProxy));
app.get("/api/video/jobs/:id", runHandler(getVideoJobStatusProxy));
app.get("/api/video/jobs/:id/video", runHandler(streamVideoProxy));

// Study Tools: Spaced Repetition Flashcards, Weak Topics & Exam Mode
app.get("/api/study/flashcards", runHandler(getReviewOverview));
app.post("/api/study/flashcards/:id/review", runHandler(reviewFlashcard));
app.post("/api/study/exam/generate", runHandler(generateExam));
app.post("/api/study/exam/submit", runHandler(submitExam));

// Account deletion
app.all("/api/account", runHandler(deleteAccountHandler));

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error("❌ Server error:", err);

  if (res.headersSent) {
    return next(err);
  }

  const status = err.statusCode || err.status || 500;
  if (status >= 500) {
    captureException(err, { path: req.originalUrl, method: req.method }).catch(() => {});
  }
  const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
  const message =
    status >= 500 && isProd
      ? "Internal Server Error"
      : err.message || "Internal Server Error";

  res.status(status).json({
    success: false,
    message,
  });
});

// Connect MongoDB before accepting requests.
const startServer = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error(
        "MONGODB_URI is not configured. Set it in Render → Environment."
      );
    }
    if (!process.env.JWT_SECRET) {
      throw new Error(
        "JWT_SECRET is not configured. Set it in Render → Environment " +
        "(any long random string works)."
      );
    }

    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 8000,
    });
    console.log("✅ MongoDB connected successfully");

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`🚀 Learnify AI backend running on port ${PORT}`);
      console.log(`🔗 Health: /api/health`);
      console.log(
        allowedOrigins.length
          ? `🔒 CORS allowed origins: ${allowedOrigins.join(", ")}`
          : "🔓 CORS allowing all origins (FRONTEND_URL not set)"
      );
    });
  } catch (error) {
    console.error("❌ Failed to start Learnify AI backend:");
    console.error(error.message);
    process.exit(1);
  }
};

if (!process.env.VERCEL) {
  startServer();
}

export default app;
