import { useEffect, useState } from "react";
import api from "../services/api";
import BackButton from "../components/BackButton";
import { Timer, CheckCircle2, XCircle } from "lucide-react";

export default function ExamMode() {
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [negativeMarking, setNegativeMarking] = useState(true);
  const [minutes, setMinutes] = useState(15);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [started, setStarted] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!started || result) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          submitExam();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [started, result]);

  const startExam = async () => {
    setLoading(true);
    setError("");
    setResult(null);
    setAnswers({});
    try {
      const res = await api.post("/study/exam/generate", { limit: 15 });
      if (!res.data.questions?.length) {
        setError("No quiz questions found yet. Generate at least one lesson from your study materials first.");
        return;
      }
      setQuestions(res.data.questions);
      setSecondsLeft(minutes * 60);
      setStarted(true);
    } catch (e) {
      setError(e.response?.data?.message || "Could not generate mock exam.");
    } finally {
      setLoading(false);
    }
  };

  const submitExam = async () => {
    setLoading(true);
    try {
      const qids = questions.map((q) => q.qid);
      const res = await api.post("/study/exam/submit", { answers, qids, negativeMarking });
      setResult(res.data);
      setStarted(false);
    } catch (e) {
      setError(e.response?.data?.message || "Failed to grade exam.");
    } finally {
      setLoading(false);
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div style={{ maxWidth: 820, margin: "24px auto 80px", display: "grid", gap: 20 }}>
      <BackButton to="/dashboard" label="Back to Dashboard" />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div>
          <span className="eyebrow">JEE / NEET / GATE / SEMESTER</span>
          <h1 style={{ margin: "4px 0" }}>Timed Mock Exam</h1>
        </div>
        {started && (
          <div className="badge" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 15 }}>
            <Timer size={16} /> {mins}:{secs}
          </div>
        )}
      </div>

      {error && <div className="error">{error}</div>}

      {!started && !result && (
        <section className="content-card" style={{ display: "grid", gap: 14 }}>
          <p style={{ margin: 0, color: "var(--muted)" }}>
            Simulate real exam pressure using questions across your study materials. Graded on the server.
          </p>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
            <label style={{ fontSize: 14 }}>
              Duration (mins):{" "}
              <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
                <option value={10}>10 min</option>
                <option value={15}>15 min</option>
                <option value={30}>30 min</option>
              </select>
            </label>
            <label style={{ fontSize: 14, display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={negativeMarking} onChange={(e) => setNegativeMarking(e.target.checked)} />
              Negative Marking (-0.25 per wrong answer)
            </label>
          </div>
          <button type="button" className="btn btn-primary" onClick={startExam} disabled={loading}>
            {loading ? "Preparing Exam..." : "Start Timed Mock Exam →"}
          </button>
        </section>
      )}

      {started && (
        <div style={{ display: "grid", gap: 16 }}>
          {questions.map((q, idx) => (
            <section key={q.qid} className="content-card" style={{ display: "grid", gap: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--primary)" }}>{q.lessonTitle}</div>
              <strong style={{ fontSize: 15 }}>{idx + 1}. {q.question}</strong>
              <div style={{ display: "grid", gap: 8 }}>
                {q.options.map((opt, oi) => (
                  <label
                    key={oi}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "8px 12px",
                      borderRadius: 8,
                      border: answers[q.qid] === oi ? "1px solid var(--primary)" : "1px solid var(--border)",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="radio"
                      name={q.qid}
                      checked={answers[q.qid] === oi}
                      onChange={() => setAnswers((prev) => ({ ...prev, [q.qid]: oi }))}
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            </section>
          ))}
          <button type="button" className="btn btn-primary" onClick={submitExam} disabled={loading}>
            {loading ? "Grading..." : "Submit Exam →"}
          </button>
        </div>
      )}

      {result && (
        <section className="content-card" style={{ display: "grid", gap: 16 }}>
          <div>
            <h2 style={{ margin: 0 }}>Score: {result.score} / {result.maxScore}</h2>
            <p style={{ color: "var(--muted)", margin: "4px 0 0" }}>
              Correct: {result.correctCount} · Wrong: {result.wrongCount} · Skipped: {result.skippedCount}
            </p>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            {result.breakdown.map((b, i) => (
              <div key={b.qid} style={{ padding: 12, borderRadius: 10, border: "1px solid var(--border)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
                  {b.isCorrect ? <CheckCircle2 size={16} color="#10b981" /> : <XCircle size={16} color="#ef4444" />}
                  <span>{i + 1}. {b.question}</span>
                </div>
                <div style={{ fontSize: 13, marginTop: 4 }}>
                  Correct Answer: <b>{b.correctAnswer}</b>
                </div>
                {b.explanation && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>{b.explanation}</div>}
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setResult(null)}>
            Take Another Mock Exam
          </button>
        </section>
      )}
    </div>
  );
}
