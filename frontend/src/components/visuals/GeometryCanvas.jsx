import { useState } from "react";

export default function GeometryCanvas({ points = [], segments = [], circles = [] }) {
  const [step, setStep] = useState(segments.length + circles.length);
  const width = 420;
  const height = 260;
  const byId = Object.fromEntries(points.map((p) => [p.id, p]));
  const totalSteps = segments.length + circles.length;

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", maxWidth: width, borderRadius: 12, background: "#0d1224", border: "1px solid rgba(109,93,252,0.3)" }}
        role="img"
        aria-label="Geometry canvas"
      >
        {circles.slice(0, step).map((c, i) => (
          <circle key={i} cx={c.cx} cy={c.cy} r={c.r} fill="none" stroke="#22d3ee" strokeWidth="2" />
        ))}
        {segments.slice(0, Math.max(0, step - circles.length)).map((s, i) => {
          const a = byId[s.from];
          const b = byId[s.to];
          if (!a || !b) return null;
          return (
            <g key={i}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#a78bfa" strokeWidth="2.2" />
              {s.label && (
                <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 6} fill="#cbd5e1" fontSize="11" textAnchor="middle">
                  {s.label}
                </text>
              )}
            </g>
          );
        })}
        {points.map((p) => (
          <g key={p.id}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#10b981" />
            <text x={p.x + 8} y={p.y - 6} fill="#f8fafc" fontSize="12" fontWeight="bold">
              {p.label || p.id}
            </text>
          </g>
        ))}
      </svg>
      {totalSteps > 1 && (
        <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 8 }}>
          <span>Construction step: {step}/{totalSteps}</span>
          <input type="range" min={0} max={totalSteps} value={step} onChange={(e) => setStep(Number(e.target.value))} />
        </label>
      )}
    </div>
  );
}
