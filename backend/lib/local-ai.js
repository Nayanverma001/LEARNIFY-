// Unified, independent multi-provider AI Gateway for Learnify AI.
// Removes the local Ollama server dependency so the backend runs
// seamlessly on Vercel, Render, or any local machine without a local
// LLM daemon.
//
// Provider fallback order (tries each configured provider in sequence):
//   1. Groq                 (GROQ_API_KEY)
//   2. OpenRouter           (OPENROUTER_API_KEY)
//   3. Cloudflare Workers AI (CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN)
//   4. Google Gemini        (GEMINI_API_KEY - last fallback)
//   5. Custom OpenAI-compat (CUSTOM_AI_BASE_URL, optional CUSTOM_AI_API_KEY)

import crypto from "node:crypto";
import mongoose from "mongoose";
import AICache from "../models/AICache.js";

const TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || process.env.LOCAL_LLM_TIMEOUT_MS || 60000);
const CIRCUIT_BREAKER_MS = 60_000;
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const GEMINI_DISCOVERY_TTL_MS = 10 * 60 * 1000;
const GROQ_MAX_PROMPT_CHARS = 22000;

const circuitOpenUntil = new Map();
let geminiDiscoveryCache = { keyHash: "", models: [], expiresAt: 0 };

const GEMINI_PREFERRED_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite-preview",
  "gemini-3.1-flash-lite",
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
];

function isDeprecatedGeminiModel(modelName) {
  const name = String(modelName || "").toLowerCase();
  return (
    name.includes("gemini-1.0") ||
    name.includes("gemini-1.5") ||
    name.includes("gemini-2.0") ||
    name.includes("gemini-2.5")
  );
}

async function getGeminiCandidateModels(apiKey) {
  const preferredModel = (process.env.GEMINI_MODEL || "").trim();
  if (preferredModel) {
    return [preferredModel];
  }

  const keyHash = crypto.createHash("sha256").update(apiKey).digest("hex").slice(0, 12);
  if (
    geminiDiscoveryCache.keyHash === keyHash &&
    geminiDiscoveryCache.expiresAt > Date.now() &&
    geminiDiscoveryCache.models.length > 0
  ) {
    return geminiDiscoveryCache.models;
  }

  for (const ver of ["v1beta", "v1"]) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/${ver}/models?key=${apiKey}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (!res.ok) continue;
      const data = await res.json();
      const available = (data?.models || [])
        .filter(
          (m) =>
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes("generateContent")
        )
        .map((m) => String(m.name || "").replace(/^models\//, ""))
        .filter((name) => name && !isDeprecatedGeminiModel(name));

      const matched = GEMINI_PREFERRED_MODELS.filter((m) => available.includes(m));
      const discovered = matched.length > 0 ? matched : available.slice(0, 4);
      if (discovered.length > 0) {
        geminiDiscoveryCache = {
          keyHash,
          models: discovered,
          expiresAt: Date.now() + GEMINI_DISCOVERY_TTL_MS,
        };
        return discovered;
      }
    } catch {
      // Ignore discovery errors and fall back to static modern list
    }
  }

  return ["gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-flash-lite-latest"];
}

function condensePromptForTokenLimit(prompt, maxChars = GROQ_MAX_PROMPT_CHARS) {
  const text = String(prompt || "");
  if (text.length <= maxChars) return text;
  const headChars = Math.floor(maxChars * 0.65);
  const tailChars = maxChars - headChars - 80;
  return `${text.slice(0, headChars)}\n\n[...middle study material condensed to fit token limit...]\n\n${text.slice(-tailChars)}`;
}

async function callGemini(prompt, isJson = true) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;
  const candidateModels = await getGeminiCandidateModels(apiKey);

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
    throw new Error(`${name} (${model}) failed (${res.status}): ${errText.slice(0, 300)}`);
  }
  const data = await res.json();
  return (data?.choices?.[0]?.message?.content || "").trim();
}

async function callGroq(prompt, isJson = false) {
  const apiKey = (process.env.GROQ_API_KEY || "").trim();
  if (!apiKey) return null;
  const model = (process.env.GROQ_MODEL || "llama-3.3-70b-versatile").trim();
  const safePrompt = condensePromptForTokenLimit(prompt, GROQ_MAX_PROMPT_CHARS);
  if (safePrompt.length < String(prompt || "").length) {
    console.warn(`[AI] Groq prompt condensed from ${prompt.length} to ${safePrompt.length} chars for TPM safety`);
  }
  return callOpenAICompatible({
    name: "Groq",
    url: "https://api.groq.com/openai/v1/chat/completions",
    apiKey,
    model,
    prompt: safePrompt,
    isJson,
  });
}

async function callOpenRouter(prompt, isJson = false) {
  const apiKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (!apiKey) return null;
  const model = (process.env.OPENROUTER_MODEL || "google/gemma-4-26b-a4b-it:free").trim();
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

async function callCloudflare(prompt) {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || process.env.CF_ACCOUNT_ID || "").trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || process.env.CF_API_TOKEN || "").trim();
  if (!accountId || !apiToken) return null;
  const model = (process.env.CLOUDFLARE_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast").trim();
  return callOpenAICompatible({
    name: "Cloudflare",
    url: `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`,
    apiKey: apiToken,
    model,
    prompt,
    isJson: false,
  });
}

async function callCustomAI(prompt, isJson = false) {
  const baseUrl = (process.env.CUSTOM_AI_BASE_URL || "").trim().replace(/\/+$/, "");
  if (!baseUrl) return null;
  const apiKey = (process.env.CUSTOM_AI_API_KEY || "").trim();
  const model = (process.env.CUSTOM_AI_MODEL || "default").trim();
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
  const cfConfigured = Boolean(
    (process.env.CLOUDFLARE_ACCOUNT_ID || process.env.CF_ACCOUNT_ID || "").trim() &&
    (process.env.CLOUDFLARE_API_TOKEN || process.env.CF_API_TOKEN || "").trim()
  );
  return {
    groq: Boolean((process.env.GROQ_API_KEY || "").trim()),
    openrouter: Boolean((process.env.OPENROUTER_API_KEY || "").trim()),
    cloudflare: cfConfigured,
    gemini: Boolean((process.env.GEMINI_API_KEY || "").trim()),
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
    { name: "Groq", fn: () => callGroq(prompt, isJson) },
    { name: "OpenRouter", fn: () => callOpenRouter(prompt, isJson) },
    { name: "Cloudflare", fn: () => callCloudflare(prompt) },
    { name: "Gemini", fn: () => callGemini(prompt, isJson) },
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
      console.error(`[AI] ${provider.name} failed (${Date.now() - started}ms), circuit open 60s:`, e.message);
      errors.push(`${provider.name}: ${e.message}`);
    }
  }

  if (errors.length > 0) {
    console.error("[AI] All configured AI providers failed:", errors.join(" | "));
    throw Object.assign(
      new Error("AI is currently busy or unavailable. Please try again in a moment."),
      { statusCode: 503 }
    );
  }
  console.error(
    "[AI] No AI provider configured. Set GROQ_API_KEY, OPENROUTER_API_KEY, CLOUDFLARE_ACCOUNT_ID+CLOUDFLARE_API_TOKEN, GEMINI_API_KEY, or CUSTOM_AI_BASE_URL."
  );
  throw Object.assign(
    new Error("AI service is currently unavailable. Please try again later."),
    { statusCode: 503 }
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
