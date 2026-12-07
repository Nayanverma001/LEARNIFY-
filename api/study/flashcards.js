import mongoose from "mongoose";
import { z } from "zod";
import connectDB from "../../backend/lib/db.js";
import Flashcard from "../../backend/models/Flashcard.js";
import Lesson from "../../backend/models/Lesson.js";
import Document from "../../backend/models/Document.js";
import Progress from "../../backend/models/Progress.js";
import Topic from "../../backend/models/Topic.js";
import { requireAuth } from "../../backend/lib/auth.js";
import { sendError, setCors } from "../_utils.js";

function computeStreak(progressDocs) {
  if (!progressDocs.length) return 0;
  const days = new Set(
    progressDocs.map((p) => new Date(p.updatedAt || p.createdAt).toISOString().slice(0, 10))
  );
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 60; i++) {
    const key = cursor.toISOString().slice(0, 10);
    if (days.has(key)) {
      streak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else if (i === 0) {
      // Allow streak to still count if user hasn't reviewed yet today
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export async function getReviewOverview(req, res) {
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(204).end();
  try {
    if (req.method !== "GET") return res.status(405).json({ message: "Method not allowed" });
    const { userId } = requireAuth(req);
    await connectDB();

    // Auto-sync flashcards from user's lessons if none exist yet
    const docs = await Document.find({ userId }).select("_id title").lean();
    const docIds = docs.map((d) => d._id);
    const lessons = await Lesson.find({ documentId: { $in: docIds } }).lean();

    const existingCount = await Flashcard.countDocuments({ userId });
    if (existingCount === 0 && lessons.length > 0) {
      const toCreate = [];
      for (const lesson of lessons) {
        for (const q of (lesson.quiz || []).slice(0, 5)) {
          const answer = (q.options || [])[q.answerIndex ?? 0] || "";
          if (q.question && answer) {
            toCreate.push({
              userId,
              lessonId: lesson._id,
              documentId: lesson.documentId,
              front: q.question,
              back: `${answer}${q.explanation ? ` — ${q.explanation}` : ""}`,
            });
          }
        }
      }
      if (toCreate.length) {
        await Flashcard.insertMany(toCreate);
      }
    }

    const now = new Date();
    const dueCards = await Flashcard.find({ userId, dueAt: { $lte: now } })
      .sort({ dueAt: 1 })
      .limit(30)
      .lean();
    const totalCards = await Flashcard.countDocuments({ userId });

    const progress = await Progress.find({ userId }).lean();
    const weakLessons = progress
      .filter((p) => !p.completed || (p.quizScore ?? 0) < 3)
      .slice(0, 6);
    const lessonMap = new Map(lessons.map((l) => [String(l._id), l]));
    const weakTopics = weakLessons
      .map((p) => {
        const l = lessonMap.get(String(p.lessonId));
        return l ? { lessonId: String(l._id), title: l.title, quizScore: p.quizScore ?? 0 } : null;
      })
      .filter(Boolean);

    const topics = await Topic.find({ documentId: { $in: docIds } }).sort({ order: 1 }).limit(40).lean();

    return res.json({
      dueCards,
      totalCards,
      streak: computeStreak(progress),
      weakTopics,
      topics: topics.map((t) => ({ id: String(t._id), title: t.title })),
    });
  } catch (e) {
    return sendError(res, e);
  }
}

export async function reviewFlashcard(req, res) {
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(204).end();
  try {
    if (req.method !== "POST") return res.status(405).json({ message: "Method not allowed" });
    const { userId } = requireAuth(req);
    const cardId = String(req.params?.id || req.query?.id || "").trim();
    if (!mongoose.isValidObjectId(cardId)) {
      return res.status(400).json({ message: "Invalid flashcard id" });
    }

    const schema = z.object({ quality: z.number().int().min(0).max(5) });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ message: "Quality must be 0..5" });
    }
    const { quality } = parsed.data;

    await connectDB();
    const card = await Flashcard.findOne({ _id: cardId, userId });
    if (!card) return res.status(404).json({ message: "Flashcard not found" });

    // SM-2 algorithm
    let { ease, interval, repetitions } = card;
    if (quality < 3) {
      repetitions = 0;
      interval = 1;
    } else {
      if (repetitions === 0) interval = 1;
      else if (repetitions === 1) interval = 6;
      else interval = Math.round(interval * ease);
      repetitions += 1;
    }
    ease = Math.max(1.3, ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));

    const dueAt = new Date();
    dueAt.setUTCDate(dueAt.getUTCDate() + interval);

    card.ease = Number(ease.toFixed(2));
    card.interval = interval;
    card.repetitions = repetitions;
    card.dueAt = dueAt;
    await card.save();

    return res.json({ card });
  } catch (e) {
    return sendError(res, e);
  }
}
