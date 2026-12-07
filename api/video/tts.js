import { setCors } from "../_utils.js";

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

export default async function ttsProxyHandler(req, res) {
  setCors(res, req);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ message: "Method not allowed" });

  const videoUrl = getVideoServiceUrl();
  if (!videoUrl) {
    return res.status(503).json({ message: "TTS service not configured" });
  }

  const text = String(req.body?.text || "").trim().slice(0, 500);
  const language = String(req.body?.language || "English");
  if (!text) {
    return res.status(400).json({ message: "Text is required" });
  }

  try {
    const upstream = await fetch(`${videoUrl}/api/tts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getInternalHeaders(),
      },
      body: JSON.stringify({ text, language }),
      signal: AbortSignal.timeout(10000),
    });

    if (!upstream.ok) {
      return res.status(upstream.status).json({ message: "TTS generation failed" });
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.status(200).send(buf);
  } catch {
    return res.status(503).json({ message: "TTS service temporarily unavailable" });
  }
}
