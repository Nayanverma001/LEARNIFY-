import mongoose from "mongoose";
import { z } from "zod";
import connectDB from "../../backend/lib/db.js";
import Document from "../../backend/models/Document.js";
import { requireAuth } from "../../backend/lib/auth.js";
import { generateJSON, generateText } from "../../backend/lib/local-ai.js";
import {
  createOfflineTutorLesson,
  offlineFallbackEnabled,
} from "../../backend/lib/offline-ai.js";
import {
  buildTutorPrompt,
  normalizeTutorLesson,
  retrieveTeachingContext,
  classifyIntentPrompt,
  buildMathTutorPrompt
} from "../../backend/lib/teaching-engine.js";
import { sendError, setCors } from "../_utils.js";

const VIDEO_SERVICE_URL = (
  process.env.VIDEO_SERVICE_URL ||
  process.env.VITE_VIDEO_API_URL ||
  ""
).replace(/\/+$/, "");

function internalHeaders() {
  const key = (process.env.INTERNAL_API_KEY || "").trim();
  return key
    ? { "Content-Type": "application/json", "X-Internal-Key": key }
    : { "Content-Type": "application/json" };
}

// Call the Python math solver
async function callMathSolver(expression) {
  if (!VIDEO_SERVICE_URL) return { success: false };
  try {
    const res = await fetch(`${VIDEO_SERVICE_URL}/api/math/solve`, {
      method: "POST",
      headers: internalHeaders(),
      body: JSON.stringify({ type: "solve_equation", expression }),
      signal: AbortSignal.timeout(8000),
    });
    return await res.json();
  } catch (err) {
    console.error("Math solver failed:", err);
    return { success: false };
  }
}

// Call the Python visual engine
async function callVisualEngine(spec) {
  if (!VIDEO_SERVICE_URL) return { success: false };
  try {
    const res = await fetch(`${VIDEO_SERVICE_URL}/api/visual/render`, {
      method: "POST",
      headers: internalHeaders(),
      body: JSON.stringify(spec),
      signal: AbortSignal.timeout(8000),
    });
    return await res.json();
  } catch (err) {
    console.error("Visual engine failed:", err);
    return { success: false };
  }
}

export default async function handler(req, res) {
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(204).end();

  try {
    if (req.method !== "POST") return res.status(405).json({ message: "Method not allowed" });
    const { userId } = requireAuth(req);
    const tutorSchema = z.object({
      documentId: z.string().trim().optional().nullable(),
      question: z.string().trim().min(1, "Question is required").max(2000, "Question must be 2000 characters or fewer"),
      mode: z.enum(["topic", "exam", "homework", "simple"]).optional().default("topic"),
      language: z.enum(["English", "Hinglish", "Hindi"]).optional().default("Hinglish"),
      hintStep: z.number().int().min(1).max(4).optional().default(1),
    });
    const parsed = tutorSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid input" });
    }
    const { documentId, question, mode, language, hintStep } = parsed.data;
    if (documentId && !mongoose.isValidObjectId(documentId)) {
      return res.status(400).json({ message: "Invalid document id" });
    }
    await connectDB();

    // 1. CLASSIFY INTENT
    const intentRaw = await generateText(classifyIntentPrompt(question));
    const intent = intentRaw ? intentRaw.toLowerCase().trim() : "general";
    console.log(`[Pipeline] Question classified as: ${intent}`);

    let lesson;
    let offline = false;
    let context = { sources: [] };
    
    // Fetch document if provided (required for RAG)
    let doc = null;
    if (documentId) {
      doc = await Document.findOne({ _id: documentId, userId });
      if (doc) {
        context = retrieveTeachingContext(doc.extractedText, question);
      }
    }

    try {
      let prompt = "";
      
      // 2. ROUTING
      if (intent === "math") {
        // Attempt to solve using computational layer first
        console.log("[Pipeline] Using Math Solver...");
        const solverResult = await callMathSolver(question);
        
        prompt = buildMathTutorPrompt({ question, solverResult });
      } else {
        // Default / RAG / General flow
        prompt = buildTutorPrompt({
          documentTitle: doc ? (doc.title || doc.originalFileName) : "General Knowledge",
          question: question.trim(),
          context,
        });
      }

      const modeInstructions = {
        topic: `Explain clearly in ${language} with intuition, worked example, and a visual.`,
        exam: `Focus on ${language} Exam Prep: high-yield points, common traps, formulas, and exam tips.`,
        simple: `Explain in ${language} like the student is 10 years old: ultra-simple words and everyday analogy.`,
        homework:
          hintStep === 1
            ? `HOMEWORK HINT 1 (in ${language}): Do NOT give the final answer. Only clarify what is being asked and what inputs are given.`
            : hintStep === 2
            ? `HOMEWORK HINT 2 (in ${language}): Do NOT give the final answer. Explain ONLY which concept/formula applies and why.`
            : hintStep === 3
            ? `HOMEWORK HINT 3 (in ${language}): Show ONLY the first step of the solution and ask the student to try the next step. Do NOT reveal the final answer.`
            : `HOMEWORK SOLUTION (in ${language}): Reveal the complete step-by-step worked solution clearly.`,
      };
      prompt = `${prompt}\n\nTUTOR MODE INSTRUCTION: ${modeInstructions[mode] || modeInstructions.topic}`;

      // 3. GENERATION
      const rawLesson = await generateJSON(prompt);
      
      // 4. VISUAL ENGINE (Post-processing)
      // Check if the LLM requested a specialized visual plot
      if (rawLesson.sections) {
        for (let section of rawLesson.sections) {
          if (section.visual && section.visual.type === "function_plot" && section.visual.data) {
            console.log("[Pipeline] Generating plot for:", section.visual.data.equation);
            const visualRes = await callVisualEngine(section.visual.data);
            if (visualRes.success && visualRes.svg) {
              section.visual.type = "svg";
              section.visual.data = { svg: visualRes.svg };
            }
          }
        }
      }

      lesson = normalizeTutorLesson(rawLesson, {
        question: question.trim(),
        sources: context.sources,
      });
      if (!lesson.sections.length) throw new Error("The model returned no teachable sections.");
      
    } catch (error) {
      console.warn("[Tutor] Primary lesson generation failed, using structured fallback:", error.message);
      offline = true;
      if (doc) {
        lesson = createOfflineTutorLesson(question, doc.extractedText, context.sources);
      } else {
        return res.status(500).json({ message: "Failed to generate lesson and no document available for fallback." });
      }
    }

    const quotaRemaining = res.getHeader?.("X-Daily-Quota-Remaining");
    return res.json({
      answer: lesson,
      source: offline ? "offline" : "ai",
      mode,
      language,
      ...(quotaRemaining !== undefined ? { quotaRemaining: Number(quotaRemaining) } : {}),
      lesson,
      retrievedSections: context.sources,
      intent, // Return intent for debugging/evaluation
      ...(offline
        ? {
            warning:
              "AI returned a grounded study guide directly compiled from your source material.",
          }
        : {}),
    });
  } catch (error) {
    return sendError(res, error);
  }
}