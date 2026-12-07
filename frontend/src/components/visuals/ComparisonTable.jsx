import { useState } from "react";

export default function ComparisonTable({ columns = [], rows = [] }) {
  const [revealed, setRevealed] = useState(rows.length);

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr>
              {columns.map((c, i) => (
                <th
                  key={i}
                  style={{
                    textAlign: "left",
                    padding: "8px 10px",
                    borderBottom: "2px solid var(--primary, #6d5dfc)",
                  }}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, revealed).map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => (
                  <td key={ci} style={{ padding: "8px 10px", borderBottom: "1px solid var(--border, #e4e7f0)" }}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 1 && (
        <div style={{ display: "flex", gap: 8, fontSize: 12, alignItems: "center" }}>
          <button type="button" onClick={() => setRevealed((r) => Math.max(1, r - 1))} style={{ padding: "4px 10px", borderRadius: 6, cursor: "pointer" }}>
            − Row
          </button>
          <span>Showing {revealed}/{rows.length} rows</span>
          <button type="button" onClick={() => setRevealed((r) => Math.min(rows.length, r + 1))} style={{ padding: "4px 10px", borderRadius: 6, cursor: "pointer" }}>
            + Reveal Row
          </button>
        </div>
      )}
    </div>
  );
}
