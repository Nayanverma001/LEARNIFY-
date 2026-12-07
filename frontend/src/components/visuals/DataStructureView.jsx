import { useState } from "react";

export default function DataStructureView({ kind = "array", items = [] }) {
  const [list, setList] = useState(() => items.map(String));
  const [nextVal, setNextVal] = useState("42");

  const pushItem = () => {
    const val = nextVal.trim() || String(list.length + 1);
    if (kind === "stack" || kind === "array" || kind === "linked-list" || kind === "queue") {
      setList((prev) => [...prev.slice(-11), val]);
    }
  };

  const popItem = () => {
    setList((prev) => {
      if (!prev.length) return prev;
      if (kind === "queue") return prev.slice(1);
      return prev.slice(0, -1);
    });
  };

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        {list.map((item, idx) => (
          <div key={`${item}-${idx}`} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div
              style={{
                padding: "8px 14px",
                borderRadius: 8,
                background: "rgba(109,93,252,0.16)",
                border: "1px solid rgba(109,93,252,0.45)",
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              {item}
            </div>
            {kind === "linked-list" && idx < list.length - 1 && <span style={{ color: "#22d3ee" }}>→</span>}
          </div>
        ))}
        {!list.length && <span style={{ fontSize: 12, opacity: 0.7 }}>Empty {kind}</span>}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <input
          value={nextVal}
          onChange={(e) => setNextVal(e.target.value)}
          style={{ width: 70, padding: "4px 8px", borderRadius: 6, border: "1px solid var(--border, #e4e7f0)" }}
          aria-label="New value"
        />
        <button type="button" onClick={pushItem} style={{ padding: "4px 10px", borderRadius: 6, cursor: "pointer" }}>
          {kind === "queue" ? "Enqueue" : "Push"}
        </button>
        <button type="button" onClick={popItem} style={{ padding: "4px 10px", borderRadius: 6, cursor: "pointer" }}>
          {kind === "queue" ? "Dequeue" : "Pop"}
        </button>
      </div>
    </div>
  );
}
