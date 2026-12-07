import { useMemo, useState } from "react";
import { create, all } from "mathjs";

const math = create(all, {});
// Restrict mathjs scope — never use eval or unsafe matrix/import helpers
const SAFE_FUNCS = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  log: Math.log,
  exp: Math.exp,
  pi: Math.PI,
  e: Math.E,
};

const COLORS = ["#6d5dfc", "#06b6d4", "#10b981"];

export default function FunctionGraph({ title, xMin = -6, xMax = 6, yMin = -6, yMax = 6, functions = [], params = [] }) {
  const [paramValues, setParamValues] = useState(() =>
    Object.fromEntries(params.map((p) => [p.name, p.value ?? 1]))
  );

  const width = 560;
  const height = 280;
  const pad = 32;

  const toSvgX = (x) => pad + ((x - xMin) / (xMax - xMin)) * (width - pad * 2);
  const toSvgY = (y) => height - pad - ((y - yMin) / (yMax - yMin)) * (height - pad * 2);

  const paths = useMemo(() => {
    const scopeBase = { ...SAFE_FUNCS, ...paramValues };
    return functions.slice(0, 3).map((fn, idx) => {
      let compiled;
      try {
        compiled = math.compile(fn.expr);
      } catch {
        return { label: fn.label || fn.expr, color: fn.color || COLORS[idx % 3], d: "" };
      }

      const pts = [];
      const steps = 160;
      for (let i = 0; i <= steps; i++) {
        const x = xMin + (i / steps) * (xMax - xMin);
        try {
          const y = Number(compiled.evaluate({ ...scopeBase, x }));
          if (Number.isFinite(y) && y >= yMin - 10 && y <= yMax + 10) {
            pts.push(`${pts.length === 0 ? "M" : "L"}${toSvgX(x).toFixed(1)},${toSvgY(y).toFixed(1)}`);
          }
        } catch {
          // Skip undefined domain points
        }
      }
      return {
        label: fn.label || fn.expr,
        color: fn.color || COLORS[idx % 3],
        d: pts.join(" "),
      };
    });
  }, [functions, paramValues, xMin, xMax, yMin, yMax]);

  const zeroX = toSvgX(0);
  const zeroY = toSvgY(0);

  return (
    <div style={{ display: "grid", gap: 10 }}>
      {title && <strong style={{ fontSize: 14 }}>{title}</strong>}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", maxWidth: width, borderRadius: 12, background: "#0d1224", border: "1px solid rgba(109,93,252,0.3)" }}
        role="img"
        aria-label={title || "Function graph"}
      >
        {zeroY >= pad && zeroY <= height - pad && (
          <line x1={pad} y1={zeroY} x2={width - pad} y2={zeroY} stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
        )}
        {zeroX >= pad && zeroX <= width - pad && (
          <line x1={zeroX} y1={pad} x2={zeroX} y2={height - pad} stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
        )}
        {paths.map((p, i) =>
          p.d ? <path key={i} d={p.d} fill="none" stroke={p.color} strokeWidth="2.5" /> : null
        )}
      </svg>

      {params.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
          {params.map((p) => (
            <label key={p.name} style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 8 }}>
              <span>
                {p.name} = <b>{paramValues[p.name]}</b>
              </span>
              <input
                type="range"
                min={p.min}
                max={p.max}
                step={p.step}
                value={paramValues[p.name]}
                onChange={(e) => setParamValues((prev) => ({ ...prev, [p.name]: Number(e.target.value) }))}
              />
            </label>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 12 }}>
        {paths.map((p, i) => (
          <span key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: 99, background: p.color }} />
            <span>{p.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
