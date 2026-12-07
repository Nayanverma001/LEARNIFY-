import { useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

function renderLatex(latex) {
  try {
    return katex.renderToString(String(latex || ""), { throwOnError: false, displayMode: false });
  } catch {
    return String(latex || "");
  }
}

export default function EquationSteps({ steps = [] }) {
  const [visibleCount, setVisibleCount] = useState(steps.length);

  return (
    <div style={{ display: "grid", gap: 8 }}>
      {steps.slice(0, visibleCount).map((st, idx) => (
        <div
          key={idx}
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            background: idx === visibleCount - 1 ? "rgba(109,93,252,0.14)" : "rgba(255,255,255,0.04)",
            border: idx === visibleCount - 1 ? "1px solid rgba(109,93,252,0.5)" : "1px solid var(--border, #e4e7f0)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <span dangerouslySetInnerHTML={{ __html: renderLatex(st.latex) }} />
          {st.note && <span style={{ fontSize: 12, opacity: 0.85 }}>{st.note}</span>}
        </div>
      ))}
      {steps.length > 1 && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12 }}>
          <button type="button" onClick={() => setVisibleCount((c) => Math.max(1, c - 1))} style={{ padding: "4px 10px", borderRadius: 6, cursor: "pointer" }}>
            ← Prev Step
          </button>
          <span>Step {visibleCount}/{steps.length}</span>
          <button type="button" onClick={() => setVisibleCount((c) => Math.min(steps.length, c + 1))} style={{ padding: "4px 10px", borderRadius: 6, cursor: "pointer" }}>
            Next Step →
          </button>
        </div>
      )}
    </div>
  );
}
