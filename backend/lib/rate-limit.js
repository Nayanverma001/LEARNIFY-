// Lightweight in-memory sliding-window rate limiter for Express/Vercel.
// Protects auth, AI, and upload endpoints against brute-force & quota abuse.

const buckets = new Map();
const MAX_BUCKETS = 10000;

function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

function cleanupOldBuckets(now) {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [key, entry] of buckets.entries()) {
    if (entry.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

export function createRateLimiter({ windowMs, max, keyPrefix = "rl", message = "Too many requests, please try again later." }) {
  return (req, res, next) => {
    if (req.method === "OPTIONS") return next();

    const now = Date.now();
    cleanupOldBuckets(now);

    const ip = getClientIp(req);
    const key = `${keyPrefix}:${ip}`;
    let entry = buckets.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > max) {
      return res.status(429).json({
        success: false,
        message,
      });
    }

    return next();
  };
}
