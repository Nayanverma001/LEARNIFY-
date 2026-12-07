/**
 * Lightweight, zero-dependency Sentry error forwarder.
 * Only sends events when SENTRY_DSN is configured in environment variables.
 */
function parseDsn(dsn) {
  try {
    const url = new URL(dsn);
    const publicKey = url.username;
    const projectId = url.pathname.replace(/^\/+/, "");
    if (!publicKey || !projectId) return null;
    const storeUrl = `${url.protocol}//${url.host}/api/${projectId}/store/`;
    return { publicKey, storeUrl };
  } catch {
    return null;
  }
}

export async function captureException(err, context = {}) {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || !err) return false;
  const parsed = parseDsn(dsn);
  if (!parsed) return false;

  try {
    const payload = {
      event_id: crypto.randomUUID().replace(/-/g, ""),
      timestamp: new Date().toISOString(),
      platform: "node",
      level: "error",
      environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
      exception: {
        values: [
          {
            type: err.name || "Error",
            value: String(err.message || "Unknown error"),
            stacktrace: err.stack
              ? { frames: err.stack.split("\n").slice(0, 12).map((line) => ({ filename: line.trim() })) }
              : undefined,
          },
        ],
      },
      extra: context,
    };

    const res = await fetch(parsed.storeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=learnify-lite/1.0`,
      },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}
