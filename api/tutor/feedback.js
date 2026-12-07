import mongoose from "mongoose";
import { z } from "zod";
import connectDB from "../../backend/lib/db.js";
import Feedback from "../../backend/models/Feedback.js";
import { requireAuth } from "../../backend/lib/auth.js";
import { sendError, setCors } from "../_utils.js";

const feedbackSchema = z.object({
  documentId: z.string().trim().optional().nullable(),
  rating: z.enum(["up", "down"]),
  question: z.string().trim().max(2000).optional().default(""),
  comment: z.string().trim().max(500).optional().default(""),
});

export default async function handler(req, res) {
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(204).end();
  try {
    if (req.method !== "POST") return res.status(405).json({ message: "Method not allowed" });
    const { userId } = requireAuth(req);
    const parsed = feedbackSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid feedback" });
    }
    const { documentId, rating, question, comment } = parsed.data;
    if (documentId && !mongoose.isValidObjectId(documentId)) {
      return res.status(400).json({ message: "Invalid document id" });
    }

    await connectDB();
    await Feedback.create({
      userId,
      documentId: documentId || null,
      rating,
      question,
      comment,
    });
    return res.status(201).json({ success: true });
  } catch (e) {
    return sendError(res, e);
  }
}
