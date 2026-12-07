import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import Loader from "../components/Loader";
import BackButton from "../components/BackButton";
import { Flame, Brain, Download, Calendar, AlertCircle } from "lucide-react";

export default function Review() {
  const [data, setData] = useState(null);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [examDate, setExamDate] = useState("");
  const [dailyHours, setDailyHours] = useState(2);
  const [plan, setPlan] = useState([]);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const res = await api.get("/study/flashcards");
      setData(res.data);
      setCardIdx(0);
      setFlipped(false);
    } catch (e) {
      setError(e.response?.data?.message || "Failed to load review queue.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const rateCard = async (quality) => {
    const card = data?.dueCards?.[cardIdx];
    if (!card) return;
    try {
      await api.post(`/study/flashcards/${card._id}/review`, { quality });
      setFlipped(false);
      if (cardIdx + 1 < data.dueCards.length) {
        setCardIdx((i) => i + 1);
      } else {
        load();
      }
    } catch (e) {
      setError(e.response?.data?.message || "Could not save review.");
    }
  };

  const exportAnkiCsv = () => {
    const cards = data?.dueCards || [];
    if (!cards.length) return;
    const rows = cards.map((c) => `"${String(c.front).replace(/"/g, '""')}","${String(c.back).replace(/"/g, '""')}"`);
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "learnify-anki-flashcards.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const generateStudyPlan = (e) => {
    e.preventDefault();
    const topics = data?.topics || [];
    if (!topics.length || !examDate) return;
    const today = new Date();
    const target = new Date(examDate);
    const days = Math.max(1, Math.min(30, Math.ceil((target - today) / (1000 * 60 * 60 * 24))));
    const perDay = Math.max(1, Math.ceil(topics.length / days));
    const schedule = [];
    for (let d = 0; d < days && d * perDay < topics.length; d++) {
      const slice = topics.slice(d * perDay, (d + 1) * perDay);
      const dt = new Date(today);
      dt.setDate(today.getDate() + d);
      schedule.push({
        day: d + 1,
        date: dt.toISOString().slice(0, 10),
        hours: dailyHours,
        topics: slice.map((t) => t.title),
      });
    }
    setPlan(schedule);
  };

  if (error) return <div className="error" style={{ marginTop: 20 }}><AlertCircle size={16} /> {error}</div>;
  if (!data) return <Loader text="Loading spaced repetition flashcards..." />;

  const currentCard = data.dueCards?.[cardIdx];

  return (
    <div style={{ maxWidth: 900, margin: "24px auto 80px", display: "grid", gap: 20 }}>
      <BackButton to="/dashboard" label="Back to Dashboard" />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <span className="eyebrow">SPACED REPETITION (SM-2)</span>
          <h1 style={{ margin: "4px 0" }}>Daily Review & Study Plan</h1>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <span className="badge" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Flame size={14} color="#f59e0b" /> {data.streak || 0} Day Streak
          </span>
          <span className="badge">{data.dueCards?.length || 0} Due Today</span>
          {data.dueCards?.length > 0 && (
            <button type="button" className="btn secondary" onClick={exportAnkiCsv}>
              <Download size={14} /> Anki CSV
            </button>
          )}
        </div>
      </div>

      {/* Flashcard Deck */}
      <section className="content-card">
        {!currentCard ? (
          <div style={{ textAlign: "center", padding: "24px 0" }}>
            <Brain size={32} color="var(--primary, #6d5dfc)" />
            <h3>You're all caught up!</h3>
            <p style={{ color: "var(--muted)" }}>
              Total cards in deck: {data.totalCards}. Generate lessons or quizzes from your materials to grow your deck.
            </p>
            <Link to="/exam" className="btn btn-primary">Take Timed Mock Exam →</Link>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 16 }}>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              Card {cardIdx + 1} of {data.dueCards.length}
            </div>
            <div
              onClick={() => setFlipped((f) => !f)}
              style={{
                padding: 28,
                borderRadius: 16,
                background: "var(--surface-subtle, #f1f3f9)",
                border: "1px solid var(--border, #e4e7f0)",
                cursor: "pointer",
                minHeight: 140,
                display: "grid",
                placeItems: "center",
                textAlign: "center",
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "var(--primary, #6d5dfc)", marginBottom: 8 }}>
                  {flipped ? "ANSWER" : "QUESTION (CLICK TO FLIP)"}
                </div>
                <div style={{ fontSize: 17, fontWeight: 700 }}>
                  {flipped ? currentCard.back : currentCard.front}
                </div>
              </div>
            </div>

            {flipped ? (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
                <button type="button" className="btn secondary" onClick={() => rateCard(1)}>Again (1d)</button>
                <button type="button" className="btn secondary" onClick={() => rateCard(3)}>Hard</button>
                <button type="button" className="btn btn-primary" onClick={() => rateCard(4)}>Good</button>
                <button type="button" className="btn secondary" onClick={() => rateCard(5)}>Easy</button>
              </div>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => setFlipped(true)}>
                Show Answer
              </button>
            )}
          </div>
        )}
      </section>

      {/* Weak Topics */}
      {data.weakTopics?.length > 0 && (
        <section className="content-card">
          <h3 style={{ margin: "0 0 10px" }}>What to Revise (Weak Topics)</h3>
          <div style={{ display: "grid", gap: 8 }}>
            {data.weakTopics.map((wt) => (
              <div key={wt.lessonId} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", borderRadius: 10, border: "1px solid var(--border)" }}>
                <span>{wt.title} (Last score: {wt.quizScore})</span>
                <Link to={`/lessons/${wt.lessonId}`} className="btn secondary" style={{ padding: "4px 10px", fontSize: 12 }}>
                  Revise Lesson →
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Study Plan Generator */}
      <section className="content-card">
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <Calendar size={18} color="var(--primary, #6d5dfc)" />
          <h3 style={{ margin: 0 }}>Exam Study Plan Generator</h3>
        </div>
        <form onSubmit={generateStudyPlan} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
          <label style={{ fontSize: 13 }}>
            Exam Date
            <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} required style={{ display: "block", marginTop: 4, padding: 8, borderRadius: 8 }} />
          </label>
          <label style={{ fontSize: 13 }}>
            Hours / Day
            <input type="number" min={1} max={12} value={dailyHours} onChange={(e) => setDailyHours(Number(e.target.value))} style={{ display: "block", marginTop: 4, padding: 8, borderRadius: 8, width: 90 }} />
          </label>
          <button type="submit" className="btn btn-primary">Build Study Plan</button>
        </form>

        {plan.length > 0 && (
          <div style={{ marginTop: 14, display: "grid", gap: 8 }}>
            {plan.map((p) => (
              <div key={p.day} style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)" }}>
                <strong>Day {p.day} ({p.date}) · {p.hours}h:</strong>{" "}
                <span style={{ color: "var(--muted)" }}>{p.topics.join(", ")}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
