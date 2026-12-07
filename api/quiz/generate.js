import mongoose from "mongoose";
import connectDB from "../../backend/lib/db.js";
import Lesson from "../../backend/models/Lesson.js";
import Quiz from "../../backend/models/Quiz.js";
import Document from "../../backend/models/Document.js";
import { requireAuth } from "../../backend/lib/auth.js";
import { sendError, setCors } from "../_utils.js";

function sanitizeQuizForClient(quiz) {
  if (!quiz) return quiz;
  return {
    ...quiz,
    questions: (quiz.questions || []).map((q) => ({
      _id: q._id,
      question: q.question,
      options: q.options || [],
    })),
  };
}

export default async function handler(req,res){
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(204).end();
  try{
    const {userId}=requireAuth(req);
    const lessonId=req.query?.lessonId;
    if (!lessonId || !mongoose.isValidObjectId(lessonId)) {
      return res.status(400).json({ message: "Invalid lesson id" });
    }
    await connectDB();
    const lesson=await Lesson.findById(lessonId).lean();
    if(!lesson)return res.status(404).json({message:"Lesson not found"});
    const doc=await Document.findOne({_id:lesson.documentId,userId});
    if(!doc)return res.status(403).json({message:"Not allowed"});
    let quiz=await Quiz.findOne({lessonId}).lean();
    if(!quiz) {
      const created = await Quiz.create({lessonId,questions:lesson.quiz||[]});
      quiz = created.toObject();
    }
    return res.json(sanitizeQuizForClient(quiz));
  }catch(e){return sendError(res,e);}
}