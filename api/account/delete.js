import connectDB from "../../backend/lib/db.js";
import { requireAuth } from "../../backend/lib/auth.js";
import User from "../../backend/models/User.js";
import Document from "../../backend/models/Document.js";
import Topic from "../../backend/models/Topic.js";
import Lesson from "../../backend/models/Lesson.js";
import Quiz from "../../backend/models/Quiz.js";
import Progress from "../../backend/models/Progress.js";
import Flashcard from "../../backend/models/Flashcard.js";
import VideoJob from "../../backend/models/VideoJob.js";
import VideoScript from "../../backend/models/VideoScript.js";
import Feedback from "../../backend/models/Feedback.js";
import DailyQuota from "../../backend/models/DailyQuota.js";
import { sendError, setCors } from "../_utils.js";

export default async function deleteAccountHandler(req, res) {
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "DELETE" && req.method !== "POST") {
    return sendError(res, 405, "Method not allowed");
  }

  try {
    const auth = requireAuth(req);
    await connectDB();

    const userId = auth.userId || auth.id;
    const docs = await Document.find({ userId }).select("_id").lean();
    const docIds = docs.map((d) => d._id);

    const topics = docIds.length
      ? await Topic.find({ documentId: { $in: docIds } }).select("_id").lean()
      : [];
    const topicIds = topics.map((t) => t._id);

    const lessons = topicIds.length
      ? await Lesson.find({ topicId: { $in: topicIds } }).select("_id").lean()
      : [];
    const lessonIds = lessons.map((l) => l._id);

    await Promise.all([
      Progress.deleteMany({ userId }),
      Flashcard.deleteMany({ userId }),
      VideoJob.deleteMany({ userId }),
      VideoScript.deleteMany({ userId }),
      Feedback.deleteMany({ userId }),
      DailyQuota.deleteMany({ key: { $regex: String(userId) } }),
      lessonIds.length ? Quiz.deleteMany({ lessonId: { $in: lessonIds } }) : Promise.resolve(),
      topicIds.length ? Lesson.deleteMany({ topicId: { $in: topicIds } }) : Promise.resolve(),
      docIds.length ? Topic.deleteMany({ documentId: { $in: docIds } }) : Promise.resolve(),
      Document.deleteMany({ userId }),
      User.deleteOne({ _id: userId }),
    ]);

    res.setHeader(
      "Set-Cookie",
      "token=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax"
    );

    return res.status(200).json({
      ok: true,
      message: "Your account and all associated study data have been permanently deleted.",
    });
  } catch (err) {
    if (err.statusCode) {
      return sendError(res, err.statusCode, err.message);
    }
    if (err.message === "Unauthorized" || err.name === "JsonWebTokenError") {
      return sendError(res, 401, "Unauthorized");
    }
    console.error("Account delete error:", err);
    return sendError(res, 500, "Failed to delete account");
  }
}
