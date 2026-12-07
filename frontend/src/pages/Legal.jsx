import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldAlert, Trash2, Lock, FileText, ArrowLeft } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

export default function Legal({ mode = "privacy" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleDeleteAccount() {
    setDeleting(true);
    setErrorMsg("");
    try {
      await api.delete("/account");
      logout();
      setStatusMsg("Your account and all study data have been permanently deleted.");
      setTimeout(() => navigate("/"), 1500);
    } catch (err) {
      setErrorMsg(err?.response?.data?.message || "Failed to delete account.");
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  }

  const isPrivacy = mode === "privacy";

  return (
    <div style={{ maxWidth: 820, margin: "0 auto", padding: "36px 20px 80px", lineHeight: 1.7 }}>
      <Link
        to="/"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          color: "var(--muted)",
          textDecoration: "none",
          fontSize: 14,
          marginBottom: 20,
        }}
      >
        <ArrowLeft size={15} /> Back to Home
      </Link>

      <div style={{ display: "flex", gap: 12, marginBottom: 24 }}>
        <Link
          to="/privacy"
          style={{
            padding: "8px 16px",
            borderRadius: 10,
            textDecoration: "none",
            fontWeight: 700,
            fontSize: 14,
            background: isPrivacy ? "var(--purple)" : "var(--surface)",
            color: isPrivacy ? "#fff" : "var(--text)",
            border: "1px solid var(--border)",
          }}
        >
          Privacy Policy
        </Link>
        <Link
          to="/terms"
          style={{
            padding: "8px 16px",
            borderRadius: 10,
            textDecoration: "none",
            fontWeight: 700,
            fontSize: 14,
            background: !isPrivacy ? "var(--purple)" : "var(--surface)",
            color: !isPrivacy ? "#fff" : "var(--text)",
            border: "1px solid var(--border)",
          }}
        >
          Terms of Service
        </Link>
      </div>

      {isPrivacy ? (
        <article
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 16,
            padding: "28px 32px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <Lock size={20} color="#6d5dfc" />
            <h1 style={{ margin: 0, fontSize: "1.75rem", fontWeight: 800 }}>Privacy Policy</h1>
          </div>
          <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 0 }}>
            Last updated: December 2026 · Learnify AI
          </p>

          <h3>1. What Data We Store</h3>
          <p>
            When you create an account, we store your name, email address, hashed password (bcrypt),
            uploaded study notes/PDF text, generated lessons, quizzes, SM-2 flashcard progress, and
            tutor feedback in MongoDB Atlas.
          </p>

          <h3>2. Free-Tier AI Provider Transparency (Important)</h3>
          <p>
            Learnify AI runs on free-tier AI APIs (Groq, Google Gemini, OpenRouter). Please note:
          </p>
          <ul>
            <li>
              <strong>Private Notes:</strong> We prioritize Groq for student note processing where available.
            </li>
            <li>
              <strong>Google Gemini Free Tier:</strong> Outside the EU/UK/EEA, Google may use prompts sent to the
              free Gemini API tier to improve its models. <strong>Do not upload sensitive personal,
              financial, or confidential documents.</strong>
            </li>
            <li>
              <strong>Voice & Captions:</strong> Browser narration uses your device&apos;s built-in Web Speech
              API when available, with synced text captions as fallback.
            </li>
          </ul>

          <h3>3. Your Right to Delete Everything</h3>
          <p>
            You can permanently delete your account and all associated materials, lessons, quizzes,
            flashcards, and progress at any time.
          </p>

          {user ? (
            <div
              style={{
                marginTop: 20,
                padding: 18,
                borderRadius: 12,
                border: "1px solid rgba(239, 68, 68, 0.35)",
                background: "rgba(239, 68, 68, 0.06)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: "#ef4444" }}>
                <ShieldAlert size={18} /> Danger Zone — Delete Account ({user.email})
              </div>
              <p style={{ fontSize: 13, color: "var(--muted)", margin: "8px 0 14px" }}>
                This action is irreversible and removes all your uploaded notes, lessons, flashcards, and progress.
              </p>

              {statusMsg && <p style={{ color: "#10b981", fontWeight: 600 }}>{statusMsg}</p>}
              {errorMsg && <p style={{ color: "#ef4444", fontWeight: 600 }}>{errorMsg}</p>}

              {!confirming ? (
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "9px 16px",
                    borderRadius: 10,
                    border: "none",
                    background: "#ef4444",
                    color: "#fff",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <Trash2 size={15} /> Delete My Account & Data
                </button>
              ) : (
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDeleteAccount}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 10,
                      border: "none",
                      background: "#dc2626",
                      color: "#fff",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {deleting ? "Deleting..." : "Yes, Permanently Delete"}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirming(false)}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                      color: "var(--text)",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p style={{ fontSize: 13, color: "var(--muted)" }}>
              <Link to="/login" style={{ color: "var(--purple)", fontWeight: 600 }}>Log in</Link> to access the
              one-click account deletion tool.
            </p>
          )}
        </article>
      ) : (
        <article
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 16,
            padding: "28px 32px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <FileText size={20} color="#6d5dfc" />
            <h1 style={{ margin: 0, fontSize: "1.75rem", fontWeight: 800 }}>Terms of Service</h1>
          </div>
          <p style={{ color: "var(--muted)", fontSize: 13, marginTop: 0 }}>
            Last updated: December 2026 · Learnify AI
          </p>

          <h3>1. Educational Use</h3>
          <p>
            Learnify AI is an educational study assistant for students preparing for school boards, JEE,
            NEET, UPSC, GATE, and college exams. AI-generated explanations may occasionally contain mistakes;
            always verify critical formulas and facts against your official textbooks.
          </p>

          <h3>2. Fair-Use Quota</h3>
          <p>
            To keep Learnify AI free for everyone, each account has a daily AI generation quota (currently
            30 AI requests/day). Cached lessons, flashcards, and sample demos do not count against your quota.
          </p>

          <h3>3. Content Ownership</h3>
          <p>
            You retain ownership of the notes and PDFs you upload. Do not upload copyrighted material you do
            not have permission to study with, or unlawful/harmful content.
          </p>
        </article>
      )}
    </div>
  );
}
