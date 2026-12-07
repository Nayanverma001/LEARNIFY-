import { useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, ArrowRight, Globe, ShieldCheck } from "lucide-react";
import LessonPlayer from "../components/player/LessonPlayer";

const DEMO_SCRIPTS = {
  english: {
    title: "Quadratic Equations & Projectile Motion — Interactive Demo",
    language: "English",
    scenes: [
      {
        id: "demo-1",
        chapter: "1. Why Quadratics Matter",
        narration:
          "Welcome to Learnify AI. Whenever you throw a ball or launch a rocket, its height over time follows a parabola — a quadratic function y equals a x squared plus b x plus c.",
        boardItems: [
          { kind: "heading", text: "Standard Quadratic Form" },
          { kind: "formula", text: "y = ax² + bx + c" },
          { kind: "bullet", text: "a controls curvature and opening direction (upward if a > 0, downward if a < 0)." },
          { kind: "bullet", text: "c is the y-intercept — the starting height when x = 0." },
        ],
        visualComponent: {
          type: "function_graph",
          props: {
            title: "Explore Parabola Curvature (Drag sliders)",
            xMin: -5,
            xMax: 5,
            yMin: -6,
            yMax: 8,
            functions: [{ expr: "a * x^2 + b * x + c", label: "y = ax² + bx + c", color: "#38bdf8" }],
            params: [
              { name: "a", value: 1, min: -3, max: 3, step: 0.5 },
              { name: "b", value: 0, min: -4, max: 4, step: 0.5 },
              { name: "c", value: -1, min: -4, max: 4, step: 0.5 },
            ],
          },
        },
        terms: [
          { term: "Parabola", definition: "The U-shaped symmetric curve traced by any quadratic polynomial." },
          { term: "Vertex", definition: "The highest or lowest turning point of the parabola at x = -b / (2a)." },
        ],
        checkpoint: {
          question: "If a < 0 in y = ax² + bx + c, how does the parabola open?",
          options: ["Upward like a bowl", "Downward like an arch", "It becomes a straight line", "Horizontal"],
          answerIndex: 1,
          explanation: "When the leading coefficient a is negative, large x values make ax² negative, so the parabola opens downward.",
        },
      },
      {
        id: "demo-2",
        chapter: "2. The Discriminant & Roots",
        narration:
          "How do we know if a quadratic crosses the x-axis? We check the discriminant, D equals b squared minus 4 a c. If D is positive, there are two distinct real roots.",
        boardItems: [
          { kind: "heading", text: "Discriminant Rule (JEE / Class 11)" },
          { kind: "formula", text: "D = b² - 4ac" },
          { kind: "bullet", text: "D > 0 → Two distinct real roots" },
          { kind: "bullet", text: "D = 0 → One repeated real root (touches x-axis)" },
          { kind: "bullet", text: "D < 0 → Complex conjugate roots (no x-intercept)" },
        ],
        diagram: {
          kind: "table",
          data: {
            columns: ["Discriminant (D)", "Nature of Roots", "Graph Behavior"],
            rows: [
              ["D > 0", "2 Real & Distinct", "Crosses x-axis twice"],
              ["D = 0", "2 Real & Equal", "Touches x-axis at vertex"],
              ["D < 0", "No Real Roots", "Stays strictly above/below x-axis"],
            ],
          },
        },
        terms: [
          { term: "Discriminant", definition: "The expression b² - 4ac inside the square root of the quadratic formula." },
          { term: "Roots", definition: "Values of x where y = 0, i.e., where the curve meets the x-axis." },
        ],
        checkpoint: {
          question: "For x² - 4x + 4 = 0, what is the discriminant D?",
          options: ["16", "0", "-16", "4"],
          answerIndex: 1,
          explanation: "Here a = 1, b = -4, c = 4. So D = (-4)² - 4(1)(4) = 16 - 16 = 0 (one repeated root x = 2).",
        },
      },
    ],
  },
  hinglish: {
    title: "Quadratic Equations & Parabola — Hinglish Sample Lesson",
    language: "Hinglish",
    scenes: [
      {
        id: "demo-hi-1",
        chapter: "1. Parabola ka Basic Concept",
        narration:
          "Learnify AI me aapka swagat hai. Jab bhi aap koi ball upar fekte ho, uska path ek parabola hota hai — matlab y equals a x square plus b x plus c.",
        boardItems: [
          { kind: "heading", text: "Quadratic Equation ka Standard Form" },
          { kind: "formula", text: "y = ax² + bx + c" },
          { kind: "bullet", text: "a decide karta hai curve upar khulega (a > 0) ya neeche (a < 0)." },
          { kind: "bullet", text: "c batata hai graph y-axis ko kahan cut karega jab x = 0 ho." },
        ],
        visualComponent: {
          type: "function_graph",
          props: {
            title: "Sliders hila ke dekho graph kaise badalta hai",
            xMin: -5,
            xMax: 5,
            yMin: -6,
            yMax: 8,
            functions: [{ expr: "a * x^2 + b * x + c", label: "y = ax² + bx + c", color: "#38bdf8" }],
            params: [
              { name: "a", value: 1, min: -3, max: 3, step: 0.5 },
              { name: "b", value: 0, min: -4, max: 4, step: 0.5 },
              { name: "c", value: -1, min: -4, max: 4, step: 0.5 },
            ],
          },
        },
        terms: [
          { term: "Parabola", definition: "U-shape ka symmetric curve jo har quadratic function banata hai." },
          { term: "Vertex", definition: "Parabola ka sabse neeche ya sabse upar wala turning point (x = -b / 2a)." },
        ],
        checkpoint: {
          question: "Agar a < 0 ho, toh parabola kis taraf khulega?",
          options: ["Upar ki taraf", "Neeche ki taraf", "Straight line ban jayega", "Left side"],
          answerIndex: 1,
          explanation: "Jab a negative hota hai, toh badi x values pe ax² negative ho jaata hai, isliye curve neeche khulta hai.",
        },
      },
      {
        id: "demo-hi-2",
        chapter: "2. Discriminant (D) aur Roots",
        narration:
          "Graph x-axis ko kitni baar cut karega, ye Discriminant D = b square minus 4ac se pata chalta hai. Exam me ispe direct questions aate hain.",
        boardItems: [
          { kind: "heading", text: "Discriminant Formula (JEE / Board Exam)" },
          { kind: "formula", text: "D = b² - 4ac" },
          { kind: "bullet", text: "D > 0 → 2 alag-alag real roots" },
          { kind: "bullet", text: "D = 0 → 2 equal real roots (x-axis ko touch karega)" },
          { kind: "bullet", text: "D < 0 → Koi real root nahi (imaginary roots)" },
        ],
        terms: [
          { term: "Discriminant", definition: "Formula b² - 4ac jo roots ka nature batata hai." },
          { term: "Roots", definition: "Wo x values jahan y = 0 hota hai." },
        ],
        checkpoint: {
          question: "x² - 4x + 4 = 0 ke liye D ki value kya hogi?",
          options: ["16", "0", "-16", "4"],
          answerIndex: 1,
          explanation: "a = 1, b = -4, c = 4. D = (-4)² - 4(1)(4) = 16 - 16 = 0.",
        },
      },
    ],
  },
};

export default function DemoLesson() {
  const [lang, setLang] = useState("english");

  return (
    <div style={{ maxWidth: 1080, margin: "0 auto", padding: "32px 20px 80px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "4px 12px",
              borderRadius: 999,
              background: "rgba(16, 185, 129, 0.14)",
              color: "#34d399",
              fontSize: 12,
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            <Sparkles size={13} /> Zero-Quota Sample Lesson · No Login Required
          </div>
          <h1 style={{ fontSize: "clamp(1.5rem, 3vw, 2.1rem)", fontWeight: 800, margin: 0 }}>
            Interactive Whiteboard Player Demo
          </h1>
          <p style={{ color: "var(--muted)", margin: "6px 0 0", fontSize: 14 }}>
            Drag the graph sliders, tap key terms, listen to narration, and answer the checkpoint quiz.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setLang(lang === "english" ? "hinglish" : "english")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "9px 14px",
              borderRadius: 10,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              color: "var(--text)",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Globe size={15} />
            {lang === "english" ? "Switch to Hinglish" : "Switch to English"}
          </button>

          <Link
            to="/register"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "10px 16px",
              borderRadius: 10,
              background: "linear-gradient(135deg, #6d5dfc 0%, #00c2ff 100%)",
              color: "#fff",
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            Upload Your Own PDF <ArrowRight size={15} />
          </Link>
        </div>
      </div>

      <LessonPlayer script={DEMO_SCRIPTS[lang]} source="ai" />

      <div
        style={{
          marginTop: 24,
          padding: "14px 18px",
          borderRadius: 12,
          border: "1px solid var(--border)",
          background: "var(--surface)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
          fontSize: 13,
          color: "var(--muted)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ShieldCheck size={16} color="#34d399" />
          <span>
            This sample runs 100% in your browser with zero API cost. Sign up free to generate lessons from your own notes.
          </span>
        </div>
        <Link to="/privacy" style={{ color: "var(--purple)", fontWeight: 600, textDecoration: "none" }}>
          Read Privacy & Free-Tier Honesty →
        </Link>
      </div>
    </div>
  );
}
