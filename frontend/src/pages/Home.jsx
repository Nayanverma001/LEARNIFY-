import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import {
  Play,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Clock,
  UploadCloud,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  HelpCircle,
} from "lucide-react";

const BENEFITS = [
  {
    icon: <BookOpen size={20} color="#6d5dfc" />,
    title: "Interactive Whiteboard Player",
    desc: "Turn dense PDFs into step-by-step narrated lessons with live math graphs, clickable terms, and checkpoint quizzes.",
  },
  {
    icon: <BrainCircuit size={20} color="#0ea5e9" />,
    title: "Socratic Tutor in English, Hindi & Hinglish",
    desc: "Switch between Topic, Exam Prep, and Homework Hint-Ladder modes. Every answer cites your own uploaded notes.",
  },
  {
    icon: <Clock size={20} color="#10b981" />,
    title: "SM-2 Flashcards & Timed Exam Mode",
    desc: "Retain concepts with spaced repetition, track weak topics, export to Anki CSV, and practice with -0.25 negative marking.",
  },
];

const STEPS = [
  {
    num: "01",
    icon: <UploadCloud size={18} />,
    title: "Upload Notes or Paste Syllabus",
    desc: "Drop a PDF or paste any JEE, NEET, UPSC, GATE, or college chapter.",
  },
  {
    num: "02",
    icon: <Sparkles size={18} />,
    title: "Learn with Interactive Visuals",
    desc: "Watch the browser whiteboard animate formulas, sliders, and diagrams with synced voice.",
  },
  {
    num: "03",
    icon: <CheckCircle2 size={18} />,
    title: "Revise & Mock Test",
    desc: "Clear daily SM-2 flashcards and take timed mock exams with instant accuracy breakdowns.",
  },
];

const FAQS = [
  {
    q: "Can I try Learnify AI without creating an account?",
    a: "Yes! Click 'Try Sample Lesson (No Login)' to test the interactive whiteboard player, graph sliders, and Hinglish/English narration immediately.",
  },
  {
    q: "Is Learnify AI free? Are there any limits?",
    a: "Yes, it runs on free-tier AI models with a fair-use limit of 30 AI generations per day. Cached lessons, flashcards, and the sample demo are unlimited.",
  },
  {
    q: "How is my privacy handled?",
    a: "Private notes prioritize Groq where available. Free Gemini tiers may be used by Google to improve models outside EU/UK/EEA, so avoid uploading confidential personal documents. You can delete your account and all data anytime.",
  },
];

export default function Home() {
  const { user } = useAuth();

  return (
    <div style={{ maxWidth: 1120, margin: "0 auto", padding: "36px 20px 80px" }}>
      {/* Hero Section */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        style={{
          textAlign: "center",
          padding: "44px 20px 52px",
          borderRadius: 24,
          background: "linear-gradient(180deg, rgba(109, 93, 252, 0.08) 0%, rgba(14, 165, 233, 0.04) 100%)",
          border: "1px solid var(--border)",
          marginBottom: 48,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "6px 14px",
            borderRadius: 999,
            background: "rgba(109, 93, 252, 0.12)",
            color: "var(--purple)",
            fontSize: 12,
            fontWeight: 700,
            marginBottom: 18,
          }}
        >
          <Sparkles size={14} /> Built for Indian Exams (JEE · NEET · UPSC · GATE · Boards)
        </div>

        <h1
          style={{
            fontSize: "clamp(2rem, 4.5vw, 3.25rem)",
            fontWeight: 800,
            lineHeight: 1.15,
            margin: "0 auto 16px",
            maxWidth: 780,
          }}
        >
          Turn Dense Notes into{" "}
          <span
            style={{
              background: "linear-gradient(135deg, #6d5dfc 0%, #0ea5e9 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            Interactive Lessons
          </span>
        </h1>

        <p
          style={{
            fontSize: "1.08rem",
            lineHeight: 1.7,
            color: "var(--muted)",
            maxWidth: 620,
            margin: "0 auto 28px",
          }}
        >
          Upload your PDFs or syllabus topics and study with an interactive whiteboard player,
          bilingual AI tutor (English, Hindi &amp; Hinglish), SM-2 flashcards, and timed mock exams.
        </p>

        <div style={{ display: "flex", justifyContent: "center", gap: 14, flexWrap: "wrap" }}>
          <Link
            to="/demo"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "13px 22px",
              borderRadius: 12,
              background: "linear-gradient(135deg, #6d5dfc 0%, #0ea5e9 100%)",
              color: "#fff",
              fontWeight: 700,
              fontSize: 15,
              textDecoration: "none",
              boxShadow: "0 10px 25px rgba(109, 93, 252, 0.25)",
            }}
          >
            <Play size={16} /> Try Sample Lesson (No Login)
          </Link>

          <Link
            to={user ? "/dashboard" : "/register"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "13px 22px",
              borderRadius: 12,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--text)",
              fontWeight: 700,
              fontSize: 15,
              textDecoration: "none",
            }}
          >
            {user ? "Go to Dashboard" : "Start Studying Free"} <ArrowRight size={16} />
          </Link>
        </div>
      </motion.section>

      {/* 3 Benefit Blocks */}
      <section style={{ marginBottom: 52 }}>
        <h2 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: 18, textAlign: "center" }}>
          Everything You Need to Master Tough Concepts
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))",
            gap: 18,
          }}
        >
          {BENEFITS.map((b) => (
            <div
              key={b.title}
              style={{
                padding: 24,
                borderRadius: 16,
                background: "var(--surface)",
                border: "1px solid var(--border)",
              }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  background: "rgba(109, 93, 252, 0.08)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 14,
                }}
              >
                {b.icon}
              </div>
              <h3 style={{ fontSize: "1.05rem", fontWeight: 700, margin: "0 0 8px" }}>{b.title}</h3>
              <p style={{ color: "var(--muted)", fontSize: 14, lineHeight: 1.65, margin: 0 }}>{b.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section style={{ marginBottom: 52 }}>
        <h2 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: 18, textAlign: "center" }}>
          How It Works in 3 Simple Steps
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
            gap: 18,
          }}
        >
          {STEPS.map((s) => (
            <div
              key={s.num}
              style={{
                padding: 22,
                borderRadius: 16,
                background: "var(--surface)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 800, color: "var(--purple)", letterSpacing: "0.08em" }}>
                  STEP {s.num}
                </span>
                <span style={{ color: "var(--muted)" }}>{s.icon}</span>
              </div>
              <h3 style={{ fontSize: "1rem", fontWeight: 700, margin: "0 0 6px" }}>{s.title}</h3>
              <p style={{ color: "var(--muted)", fontSize: 14, lineHeight: 1.6, margin: 0 }}>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Privacy & Honesty Note */}
      <section
        style={{
          padding: "20px 24px",
          borderRadius: 16,
          background: "rgba(16, 185, 129, 0.06)",
          border: "1px solid rgba(16, 185, 129, 0.25)",
          display: "flex",
          alignItems: "flex-start",
          gap: 14,
          marginBottom: 52,
        }}
      >
        <ShieldCheck size={22} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <h3 style={{ margin: "0 0 6px", fontSize: "1rem", fontWeight: 700 }}>
            Honest Free-Tier &amp; Privacy Commitment
          </h3>
          <p style={{ margin: 0, fontSize: 14, color: "var(--muted)", lineHeight: 1.65 }}>
            If an AI provider is temporarily busy, Learnify AI never fabricates fake answers — it clearly shows
            &ldquo;Basic mode&rdquo; and uses your uploaded notes directly. You can inspect our{" "}
            <Link to="/privacy" style={{ color: "var(--purple)", fontWeight: 600 }}>Privacy Policy</Link> or
            permanently delete your account &amp; data anytime.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section style={{ marginBottom: 48 }}>
        <h2 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: 18, textAlign: "center" }}>
          Frequently Asked Questions
        </h2>
        <div style={{ display: "grid", gap: 12, maxWidth: 820, margin: "0 auto" }}>
          {FAQS.map((f) => (
            <div
              key={f.q}
              style={{
                padding: "18px 22px",
                borderRadius: 14,
                background: "var(--surface)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, marginBottom: 6 }}>
                <HelpCircle size={16} color="#6d5dfc" />
                <span>{f.q}</span>
              </div>
              <p style={{ margin: 0, color: "var(--muted)", fontSize: 14, lineHeight: 1.65 }}>{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer
        style={{
          borderTop: "1px solid var(--border)",
          paddingTop: 24,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          fontSize: 13,
          color: "var(--muted)",
        }}
      >
        <span>© {new Date().getFullYear()} Learnify AI · Built for focused students</span>
        <div style={{ display: "flex", gap: 18 }}>
          <Link to="/demo" style={{ color: "var(--muted)", textDecoration: "none" }}>Sample Demo</Link>
          <Link to="/privacy" style={{ color: "var(--muted)", textDecoration: "none" }}>Privacy Policy</Link>
          <Link to="/terms" style={{ color: "var(--muted)", textDecoration: "none" }}>Terms of Service</Link>
        </div>
      </footer>
    </div>
  );
}
