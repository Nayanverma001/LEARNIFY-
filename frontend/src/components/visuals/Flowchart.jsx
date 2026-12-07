import { useState } from "react";

export default function Flowchart({ nodes = [], edges = [] }) {
  const [active, setActive] = useState(0);
  if (!nodes.length) return null;

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        {nodes.map((n, idx) => (
          <div key={n.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              onClick={() => setActive(idx)}
              style={{
                padding: "8px 14px",
                borderRadius: 10,
                border: idx === active ? "1px solid #22d3ee" : "1px solid rgba(109,93,252,0.45)",
                background: idx === active ? "rgba(6, 182, 212, 0.2)" : "rgba(109, 93, 252, 0.14)",
                color: "var(--ink, #f8fafc)",
                fontWeight: 600,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              {n.label}
            </button>
            {idx < nodes.length - 1 && <span style={{ color: "#22d3ee", fontWeight: 700 }}>→</span>}
          </div>
        ))}
      </div>
      {edges.length > 0 && (
        <div style={{ fontSize: 12, opacity: 0.8 }}>
          Active step: <b>{nodes[active]?.label}</b>
        </div>
      )}
    </div>
  );
}
