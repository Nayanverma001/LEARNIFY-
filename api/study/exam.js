import mongoose from "mongoose";
import { z } from "zod";
import connectDB from "../../backend/lib/db.js";
import Document from "../../backend/models/Document.js";
import Lesson from "../../backend/models/Lesson.js";
import { requireAuth } from "../../backend/lib/auth.js";
import { sendError, setCors } from "../_utils.js";

export async function generateExam(req, res) {
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(204).end();
  try {
    if (req.method !== "POST") return res.status(405).json({ message: "Method not allowed" });
    const { userId } = requireAuth(req);
    const schema = z.object({
      documentIds: z.array(z.string()).optional().default([]),
      limit: z.number().int().min(1).max(30).optional().default(15),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ message: "Invalid exam request" });

    await connectDB();
    const validIds = parsed.data.documentIds.filter((id) => mongoose.isValidObjectId(id));
    const docQuery = validIds.length ? { _id: { $in: validIds }, userId } : { userId };
    const docs = await Document.find(docQuery).select("_id title").lean();
    const docIds = docs.map((d) => d._id);

    const lessons = await Lesson.find({ documentId: { $in: docIds } }).lean();
    const questions = [];
    for (const lesson of lessons) {
      (lesson.quiz || []).forEach((q, idx) => {
        if (q?.question && Array.isArray(q.options) && q.options.length >= 2) {
          questions.push({
            qid: `${lesson._id}:${idx}`,
            lessonTitle: lesson.title,
            question: q.question,
            options: q.options,
          });
        }
      });
    }

    return res.json({
      questions: questions.slice(0, parsed.data.limit),
      totalAvailable: questions.length,
    });
  } catch (e) {
    return sendError(res, e);
  }
}

export async function submitExam(req, res) {
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(204).end();
  try {
    if (req.method !== "POST") return res.status(405).json({ message: "Method not allowed" });
    const { userId } = requireAuth(req);
    const schema = z.object({
      answers: z.record(z.number().int().min(0)).default({}),
      qids: z.array(z.string()).min(1),
      negativeMarking: z.boolean().optional().default(false),
    });
    const parsed = schema.safeParse(req.body || {});
    if (!parsed.success) return res.status(400).json({ message: "Invalid exam submission" });

    await connectDB();
    const docs = await Document.find({ userId }).select("_id").lean();
    const docIdSet = new Set(docs.map((d) => String(d._id)));

    const lessonIds = [...new Set(parsed.data.qids.map((q) => q.split(":")[0]).filter((id) => mongoose.isValidObjectId(id)))];
    const lessons = await Lesson.find({ _id: { $in: lessonIds } }).lean();
    const lessonMap = new Map(
      lessons.filter((l) => docIdSet.has(String(l.documentId))).map((l) => [String(l._id), l])
    );

    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;
    const breakdown = [];

    for (const qid of parsed.data.qids) {
      const [lid, idxStr] = qid.split(":");
      const lesson = lessonMap.get(lid);
      const q = lesson?.quiz?.[Number(idxStr)];
      if (!q) continue;

      const userAns = parsed.data.answers[qid];
      const isSkipped = userAns === undefined || userAns === null;
      const isCorrect = !isSkipped && Number(userAns) === Number(q.answerIndex);

      if (isSkipped) skippedCount += 1;
      else if (isCorrect) correctCount += 1;
      else wrongCount += 1;

      breakdown.push({
        qid,
        question: q.question,
        userAnswer: isSkipped ? null : q.options?.[userAns],
        correctAnswer: q.options?.[q.answerIndex],
        isCorrect,
        explanation: q.explanation || "",
      });
    }

    const score = parsed.data.negativeMarking
      ? Number((correctCount - wrongCount * 0.25).toFixed(2))
      : correctCount;

    return res.json({
      score,
      maxScore: breakdown.length,
      correctCount,
      wrongCount,
      skippedCount,
      breakdown,
    });
  } catch (e) {
    return sendError(res, e);
  }
}
