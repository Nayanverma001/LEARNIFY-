// Unified, independent multi-provider AI Gateway for Learnify AI.
// Removes the local Ollama server dependency so the backend runs
// seamlessly on Vercel, Render, or any local machine without a local
// LLM daemon.
//
// Provider fallback order (tries each configured provider in sequence):
//   1. Google Gemini        (GEMINI_API_KEY)
//   2. Groq                 (GROQ_API_KEY)
//   3. OpenRouter           (OPENROUTER_API_KEY)
//   4. Custom OpenAI-compat (CUSTOM_AI_BASE_URL, optional CUSTOM_AI_API_KEY)

import crypto from "node:crypto";
import mongoose from "mongoose";
import AICache from "../models/AICache.js";

const TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || process.env.LOCAL_LLM_TIMEOUT_MS || 60000);
const CIRCUIT_BREAKER_MS = 60_000;
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const circuitOpenUntil = new Map();

async function callGemini(prompt, isJson = true) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;
  const preferredModel = (process.env.GEMINI_MODEL || "").trim();
  const candidateModels = [
    ...new Set(
      [
        preferredModel,
        "gemini-2.5-flash",
        "gemini-2.0-flash",
        "gemini-1.5-flash",
      ].filter(Boolean)
    ),
  ];

  let lastError = null;
  const perAttemptMs = Math.min(TIMEOUT_MS, 18000);
  for (const model of candidateModels) {
    for (const ver of ["v1beta", "v1"]) {
      try {
        const url = `https://generativelanguage.googleapis.com/${ver}/models/${model}:generateContent?key=${apiKey}`;
        const genConfig = { temperature: 0.35 };
        if (isJson && ver === "v1beta") {
          genConfig.responseMimeType = "application/json";
        }
        if (ver === "v1beta" && model.includes("2.5")) {
          genConfig.thinkingConfig = { thinkingBudget: 0 };
        }

        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: genConfig,
          }),
          signal: AbortSignal.timeout(perAttemptMs),
        });
        if (res.ok) {
          const data = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) return text.trim();
        } else {
          const errText = await res.text().catch(() => "");
          lastError = new Error(
            `Gemini (${model} ${ver}) failed (${res.status}): ${errText.slice(0, 200)}`
          );
          if (res.status === 429 || res.status === 404) break;
        }
      } catch (err) {
        lastError = err;
      }
    }
  }
  if (lastError) throw lastError;
  return null;
}

async function callOpenAICompatible({ name, url, apiKey, model, prompt, isJson = false, extraHeaders = {} }) {
  const headers = {
    "Content-Type": "application/json",
    ...extraHeaders,
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const body = {
    model,
    messages: [{ role: "user", content: prompt }],
    temperature: 0.35,
  };
  if (isJson) {
    body.response_format = { type: "json_object" };
  }

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`${name} request failed (${res.status}): ${errText.slice(0, 300)}`);
  }
  const data = await res.json();
  return (data?.choices?.[0]?.message?.content || "").trim();
}

async function callGroq(prompt, isJson = false) {
  const apiKey = (process.env.GROQ_API_KEY || "").trim();
  if (!apiKey) return null;
  const model = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
  return callOpenAICompatible({
    name: "Groq",
    url: "https://api.groq.com/openai/v1/chat/completions",
    apiKey,
    model,
    prompt,
    isJson,
  });
}

async function callOpenRouter(prompt, isJson = false) {
  const apiKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (!apiKey) return null;
  const model = process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free";
  return callOpenAICompatible({
    name: "OpenRouter",
    url: "https://openrouter.ai/api/v1/chat/completions",
    apiKey,
    model,
    prompt,
    isJson,
    extraHeaders: {
      "HTTP-Referer": process.env.FRONTEND_URL || "https://learnify-ai.app",
      "X-Title": "Learnify AI",
    },
  });
}

async function callCustomAI(prompt, isJson = false) {
  const baseUrl = (process.env.CUSTOM_AI_BASE_URL || "").trim().replace(/\/+$/, "");
  if (!baseUrl) return null;
  const apiKey = (process.env.CUSTOM_AI_API_KEY || "").trim();
  const model = process.env.CUSTOM_AI_MODEL || "default";
  const url = baseUrl.endsWith("/chat/completions") ? baseUrl : `${baseUrl}/chat/completions`;
  return callOpenAICompatible({
    name: "CustomAI",
    url,
    apiKey,
    model,
    prompt,
    isJson,
  });
}

export function getAIProviderStatus() {
  return {
    gemini: Boolean((process.env.GEMINI_API_KEY || "").trim()),
    groq: Boolean((process.env.GROQ_API_KEY || "").trim()),
    openrouter: Boolean((process.env.OPENROUTER_API_KEY || "").trim()),
    custom: Boolean((process.env.CUSTOM_AI_BASE_URL || "").trim()),
  };
}

async function callAI(prompt, isJson = false, { skipCache = false } = {}) {
  const cacheKey = crypto
    .createHash("sha256")
    .update(`${isJson ? "json" : "text"}:${prompt}`)
    .digest("hex");

  if (!skipCache && mongoose.connection.readyState === 1) {
    try {
      const cached = await AICache.findOne({ key: cacheKey }).lean();
      if (cached?.response) {
        console.log(`[AI] Cache hit (${cached.provider})`);
        return cached.response;
      }
    } catch {
      // Cache read failure should never block AI calls
    }
  }

  const providers = [
    { name: "Gemini", fn: () => callGemini(prompt, isJson) },
    { name: "Groq", fn: () => callGroq(prompt, isJson) },
    { name: "OpenRouter", fn: () => callOpenRouter(prompt, isJson) },
    { name: "CustomAI", fn: () => callCustomAI(prompt, isJson) },
  ];

  const now = Date.now();
  const errors = [];
  for (const provider of providers) {
    const blockedUntil = circuitOpenUntil.get(provider.name) || 0;
    if (blockedUntil > now) {
      continue;
    }

    const started = Date.now();
    try {
      const res = await provider.fn();
      if (res) {
        circuitOpenUntil.delete(provider.name);
        console.log(`[AI] ${provider.name} succeeded in ${Date.now() - started}ms`);
        if (!skipCache && mongoose.connection.readyState === 1) {
          AICache.updateOne(
            { key: cacheKey },
            {
              $set: {
                provider: provider.name,
                response: res,
                expiresAt: new Date(Date.now() + CACHE_TTL_MS),
              },
            },
            { upsert: true }
          ).catch(() => {});
        }
        return res;
      }
    } catch (e) {
      circuitOpenUntil.set(provider.name, Date.now() + CIRCUIT_BREAKER_MS);
      console.warn(`[AI] ${provider.name} failed (${Date.now() - started}ms), circuit open 60s:`, e.message);
      errors.push(`${provider.name}: ${e.message}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`All configured AI providers failed. ${errors.join(" | ")}`);
  }
  throw new Error(
    "No AI provider configured. Set GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, or CUSTOM_AI_BASE_URL."
  );
}

function stripCodeFences(text) {
  return String(text || "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
}

export function repairJsonString(raw) {
  let str = stripCodeFences(raw);

  // 1. Try direct parse
  try {
    return JSON.parse(str);
  } catch {
    // Continue to repair
  }

  // 2. Extract outermost { } or [ ]
  const firstBrace = str.indexOf("{");
  const firstBracket = str.indexOf("[");
  let start = -1;
  let isObject = true;
  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    start = firstBrace;
    isObject = true;
  } else if (firstBracket !== -1) {
    start = firstBracket;
    isObject = false;
  }

  if (start !== -1) {
    const end = isObject ? str.lastIndexOf("}") : str.lastIndexOf("]");
    if (end > start) {
      str = str.slice(start, end + 1);
    }
  }

  try {
    return JSON.parse(str);
  } catch {
    // Continue
  }

  // 3. State machine to sanitize LaTeX, bad backslashes, bad unicode and control characters inside JSON strings
  let result = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < str.length; i++) {
    const char = str[i];

    if (inString) {
      if (escaped) {
        // Character immediately following a backslash
        if (
          char === '"' ||
          char === '\\' ||
          char === '/' ||
          char === 'b' ||
          char === 'f' ||
          char === 'n' ||
          char === 'r' ||
          char === 't'
        ) {
          result += '\\' + char;
        } else if (char === 'u') {
          // Check if followed by exactly 4 hex characters
          const hex = str.slice(i + 1, i + 5);
          if (/^[0-9a-fA-F]{4}$/.test(hex)) {
            result += '\\u';
          } else {
            // Bad unicode escape like \user or \url -> turn into literal \u
            result += '\\\\u';
          }
        } else {
          // Unescaped LaTeX or special backslash like \alpha, \frac, \sigma, \d, \s -> escape it
          result += '\\\\' + char;
        }
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === '"') {
        inString = false;
        result += '"';
      } else if (char === '\n') {
        result += '\\n';
      } else if (char === '\r') {
        result += '\\r';
      } else if (char === '\t') {
        result += '\\t';
      } else {
        result += char;
      }
    } else {
      if (char === '"') {
        inString = true;
      }
      result += char;
    }
  }

  if (escaped) {
    result += '\\\\';
  }

  // Try parsing sanitized string
  try {
    return JSON.parse(result);
  } catch {
    // Remove trailing commas before } or ]
    const withoutTrailing = result.replace(/,\s*([}\]])/g, "$1");
    try {
      return JSON.parse(withoutTrailing);
    } catch (finalErr) {
      throw new Error(`JSON repair failed: ${finalErr.message}`);
    }
  }
}

export async function generateText(prompt) {
  return callAI(prompt, false);
}

export async function generateJSON(prompt) {
  const output = await callAI(
    `${prompt}\n\nIMPORTANT: Return ONLY a valid, parseable JSON object. Escape all LaTeX formulas and quotes properly.`,
    true
  );
  return repairJsonString(output);
}
