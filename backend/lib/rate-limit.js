import mongoose from "mongoose";
import connectDB from "./db.js";
import RateLimit from "../models/RateLimit.js";
import DailyQuota from "../models/DailyQuota.js";
import { requireAuth } from "./auth.js";

// Fallback in-memory buckets when DB is unavailable
const memBuckets = new Map();
const MAX_MEM_BUCKETS = 5000;

function getClientIp(req) {
  // Express with `trust proxy` sets req.ip accurately without trusting raw spoofed headers
  return req.ip || req.socket?.remoteAddress || "unknown";
}

function memCheck(key, windowMs, max) {
  const now = Date.now();
  if (memBuckets.size > MAX_MEM_BUCKETS) {
    for (const [k, v] of memBuckets.entries()) {
      if (v.resetAt <= now) memBuckets.delete(k);
    }
  }
  let entry = memBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
    memBuckets.set(key, entry);
  }
  entry.count += 1;
  return { count: entry.count, resetAt: entry.resetAt };
}

async function mongoIncrement(Model, key, expiresAt) {
  await connectDB();
  const now = new Date();
  // Clean expired key atomically or upsert
  await Model.deleteOne({ key, expiresAt: { $lte: now } }).catch(() => {});
  const doc = await Model.findOneAndUpdate(
    { key },
    {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt },
    },
    { upsert: true, new: true }
  ).lean();
  return { count: doc.count, resetAt: new Date(doc.expiresAt).getTime() };
}

export function createRateLimiter({
  windowMs,
  max,
  keyPrefix = "rl",
  message = "Too many requests, please try again later.",
}) {
  return async (req, res, next) => {
    if (req.method === "OPTIONS") return next();

    const ip = getClientIp(req);
    const windowBucket = Math.floor(Date.now() / windowMs);
    const key = `${keyPrefix}:${ip}:${windowBucket}`;
    const expiresAt = new Date((windowBucket + 1) * windowMs);

    let count;
    let resetAt;
    try {
      if (process.env.MONGODB_URI && mongoose.connection.readyState === 1) {
        ({ count, resetAt } = await mongoIncrement(RateLimit, key, expiresAt));
      } else {
        ({ count, resetAt } = memCheck(key, windowMs, max));
      }
    } catch {
      ({ count, resetAt } = memCheck(key, windowMs, max));
    }

    const remaining = Math.max(0, max - count);
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(resetAt / 1000)));

    if (count > max) {
      return res.status(429).json({
        success: false,
        message,
        resetAt: new Date(resetAt).toISOString(),
      });
    }

    return next();
  };
}

export function createDailyQuotaLimiter({
  dailyLimit = Number(process.env.DAILY_AI_QUOTA || 30),
} = {}) {
  return async (req, res, next) => {
    if (req.method === "OPTIONS") return next();
    let userId;
    try {
      ({ userId } = requireAuth(req));
    } catch {
      // Let the route handler enforce 401 auth
      return next();
    }

    const now = new Date();
    const dayKey = now.toISOString().slice(0, 10);
    const nextMidnight = new Date(`${dayKey}T00:00:00.000Z`);
    nextMidnight.setUTCDate(nextMidnight.getUTCDate() + 1);

    const key = `quota:${userId}:${dayKey}`;
    try {
      const { count } = await mongoIncrement(DailyQuota, key, nextMidnight);
      res.setHeader("X-Daily-Quota-Limit", String(dailyLimit));
      res.setHeader("X-Daily-Quota-Remaining", String(Math.max(0, dailyLimit - count)));
      res.setHeader("X-Daily-Quota-Reset", nextMidnight.toISOString());

      if (count > dailyLimit) {
        return res.status(429).json({
          success: false,
          message: `Daily AI quota (${dailyLimit}) reached. Resets at ${nextMidnight.toISOString()}.`,
          resetAt: nextMidnight.toISOString(),
        });
      }
    } catch {
      // If quota store fails, do not block authenticated traffic
    }

    return next();
  };
}
