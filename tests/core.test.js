import test from "node:test";
import assert from "node:assert/strict";
import { signToken, requireAuth } from "../backend/lib/auth.js";
import { sendError } from "../api/_utils.js";
import { captureException } from "../backend/lib/sentry.js";

test("signToken and requireAuth verify valid JWT and reject invalid tokens", () => {
  const prevSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret-for-unit-tests-only-123456";

  try {
    const token = signToken("user_123");
    assert.equal(typeof token, "string");

    const decoded = requireAuth({ headers: { authorization: `Bearer ${token}` } });
    assert.equal(decoded.userId, "user_123");

    assert.throws(
      () => requireAuth({ headers: {} }),
      (err) => err.statusCode === 401
    );

    assert.throws(
      () => requireAuth({ headers: { authorization: "Bearer tampered.jwt.token" } }),
      (err) => err.statusCode === 401
    );
  } finally {
    process.env.JWT_SECRET = prevSecret;
  }
});

test("sendError masks 500 errors in production and preserves 4xx messages", () => {
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";

  const makeRes = () => {
    const out = { statusCode: null, body: null };
    return {
      status(code) {
        out.statusCode = code;
        return this;
      },
      json(payload) {
        out.body = payload;
        return out;
      },
    };
  };

  try {
    const r500 = sendError(makeRes(), Object.assign(new Error("DB secret leak"), { statusCode: 500 }));
    assert.equal(r500.statusCode, 500);
    assert.equal(r500.body.message, "Internal server error");

    const r401 = sendError(makeRes(), Object.assign(new Error("Authentication required"), { statusCode: 401 }));
    assert.equal(r401.statusCode, 401);
    assert.equal(r401.body.message, "Authentication required");
  } finally {
    process.env.NODE_ENV = prevEnv;
  }
});

test("captureException safely no-ops when SENTRY_DSN is unset", async () => {
  const prevDsn = process.env.SENTRY_DSN;
  delete process.env.SENTRY_DSN;
  try {
    const sent = await captureException(new Error("test"));
    assert.equal(sent, false);
  } finally {
    if (prevDsn) process.env.SENTRY_DSN = prevDsn;
  }
});
