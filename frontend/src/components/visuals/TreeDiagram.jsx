import { useState } from "react";

export default function TreeDiagram({ nodes = [], traversalOrder = [] }) {
  const [step, setStep] = useState(0);
  const order = traversalOrder.length ? traversalOrder : nodes.map((n) => n.id);
  const activeId = order[step] || nodes[0]?.id;

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {nodes.map((n) => {
          const isActive = n.id === activeId;
          return (
            <div
              key={n.id}
              style={{
                padding: "8px 14px",
                borderRadius: 999,
                border: isActive ? "2px solid #22d3ee" : "1px solid rgba(109,93,252,0.45)",
                background: isActive ? "rgba(6, 182, 212, 0.22)" : "rgba(109, 93, 252, 0.12)",
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              {n.label}
            </div>
          );
        })}
      </div>
      {order.length > 1 && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12 }}>
          <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} style={{ padding: "4px 10px", borderRadius: 6, cursor: "pointer" }}>
            ← Prev
          </button>
          <span>Step {step + 1}/{order.length}</span>
          <button type="button" onClick={() => setStep((s) => Math.min(order.length - 1, s + 1))} style={{ padding: "4px 10px", borderRadius: 6, cursor: "pointer" }}>
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
