import { Readable } from "node:stream";
import connectDB from "../../backend/lib/db.js";
import VideoJob from "../../backend/models/VideoJob.js";
import { requireAuth } from "../../backend/lib/auth.js";
import { sendError, setCors } from "../_utils.js";

function getVideoServiceUrl() {
  return (
    process.env.VIDEO_SERVICE_URL ||
    process.env.VITE_VIDEO_API_URL ||
    ""
  ).replace(/\/+$/, "");
}

function getInternalHeaders() {
  const key = (process.env.INTERNAL_API_KEY || "").trim();
  return key ? { "X-Internal-Key": key } : {};
}

export async function createVideoJobProxy(req, res) {
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(204).end();
  try {
    if (req.method !== "POST") return res.status(405).json({ message: "Method not allowed" });
    const { userId } = requireAuth(req);
    const videoUrl = getVideoServiceUrl();
    if (!videoUrl) {
      return res.status(503).json({ message: "Video service is not configured." });
    }

    await connectDB();

    const body = req.body || {};
    const form = new FormData();
    if (body.text) form.append("text", String(body.text));
    if (body.language) form.append("language", String(body.language));
    if (body.level) form.append("level", String(body.level));
    if (body.style) form.append("style", String(body.style));
    if (body.duration) form.append("duration", String(body.duration));
    if (body.voice) form.append("voice", String(body.voice));
    if (body.pace) form.append("pace", String(body.pace));

    let upstream;
    try {
      upstream = await fetch(`${videoUrl}/api/video/jobs`, {
        method: "POST",
        headers: getInternalHeaders(),
        body: form,
        signal: AbortSignal.timeout(55000),
      });
    } catch (fetchErr) {
      return res.status(503).json({
        message:
          "3D Video service is waking up on Render (free tier cold start takes ~45s) or unreachable. Please retry in 15 seconds, or use the Interactive Whiteboard Lesson above.",
      });
    }

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(upstream.status).json({
        message: data.detail || data.message || "Could not start video generation.",
      });
    }

    if (data.job_id) {
      await VideoJob.create({ jobId: data.job_id, userId, status: data.status || "queued" });
    }
    return res.status(201).json(data);
  } catch (e) {
    return sendError(res, e);
  }
}

export async function getVideoJobStatusProxy(req, res) {
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(204).end();
  try {
    if (req.method !== "GET") return res.status(405).json({ message: "Method not allowed" });
    const { userId } = requireAuth(req);
    const jobId = String(req.params?.id || req.query?.id || "").trim();
    if (!/^[a-f0-9]{12,64}$/.test(jobId)) {
      return res.status(400).json({ message: "Invalid job ID." });
    }

    await connectDB();
    const record = await VideoJob.findOne({ jobId, userId }).lean();
    if (!record) return res.status(404).json({ message: "Video job not found." });

    const videoUrl = getVideoServiceUrl();
    if (!videoUrl) return res.status(503).json({ message: "Video service is not configured." });

    const upstream = await fetch(`${videoUrl}/api/video/jobs/${jobId}`, {
      headers: getInternalHeaders(),
      signal: AbortSignal.timeout(15000),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(upstream.status).json({ message: data.detail || "Could not check video status." });
    }

    if (data.status && data.status !== record.status) {
      await VideoJob.updateOne({ _id: record._id }, { $set: { status: data.status } });
    }
    if (data.status === "done") {
      data.video_url = `/api/video/jobs/${jobId}/video`;
    }
    return res.json(data);
  } catch (e) {
    return sendError(res, e);
  }
}

export async function streamVideoProxy(req, res) {
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(204).end();
  try {
    if (req.method !== "GET") return res.status(405).json({ message: "Method not allowed" });
    // Support token query param for <video src> streaming alongside Bearer header
    if (!req.headers.authorization && typeof req.query?.token === "string" && req.query.token.trim()) {
      req.headers.authorization = `Bearer ${req.query.token.trim()}`;
    }
    const { userId } = requireAuth(req);
    const jobId = String(req.params?.id || req.query?.id || "").trim();
    if (!/^[a-f0-9]{12,64}$/.test(jobId)) {
      return res.status(400).json({ message: "Invalid job ID." });
    }

    await connectDB();
    const record = await VideoJob.findOne({ jobId, userId }).lean();
    if (!record) return res.status(404).json({ message: "Video job not found." });

    const videoUrl = getVideoServiceUrl();
    if (!videoUrl) return res.status(503).json({ message: "Video service is not configured." });

    const headers = { ...getInternalHeaders() };
    if (req.headers.range) {
      headers.Range = req.headers.range;
    }

    const upstream = await fetch(`${videoUrl}/api/video/jobs/${jobId}/video`, {
      headers,
      signal: AbortSignal.timeout(60000),
    });

    if (!upstream.ok) {
      return res.status(upstream.status).json({ message: "Video is not ready yet." });
    }

    res.status(upstream.status);
    for (const h of ["content-type", "content-length", "content-range", "accept-ranges"]) {
      const val = upstream.headers.get(h);
      if (val) res.setHeader(h, val);
    }

    if (upstream.body) {
      Readable.fromWeb(upstream.body).pipe(res);
    } else {
      res.end();
    }
  } catch (e) {
    return sendError(res, e);
  }
}
