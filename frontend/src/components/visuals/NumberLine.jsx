export default function NumberLine({ min = -5, max = 5, points = [], intervals = [], jumps = [] }) {
  const width = 560;
  const height = 120;
  const pad = 36;
  const span = Math.max(1, max - min);
  const toX = (v) => pad + ((v - min) / span) * (width - pad * 2);
  const y = 66;

  const ticks = [];
  for (let v = Math.ceil(min); v <= Math.floor(max); v++) ticks.push(v);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: "100%", maxWidth: width, borderRadius: 12, background: "#0d1224", border: "1px solid rgba(109,93,252,0.3)" }}
      role="img"
      aria-label="Number line"
    >
      <line x1={pad} y1={y} x2={width - pad} y2={y} stroke="#94a3b8" strokeWidth="2" />
      {ticks.map((t) => (
        <g key={t}>
          <line x1={toX(t)} y1={y - 5} x2={toX(t)} y2={y + 5} stroke="#94a3b8" strokeWidth="1.5" />
          <text x={toX(t)} y={y + 22} textAnchor="middle" fill="#cbd5e1" fontSize="11">
            {t}
          </text>
        </g>
      ))}
      {intervals.map((iv, i) => (
        <g key={i}>
          <line x1={toX(iv.from)} y1={y} x2={toX(iv.to)} y2={y} stroke="#22d3ee" strokeWidth="5" />
          <circle cx={toX(iv.from)} cy={y} r="5" fill={iv.leftOpen ? "#0d1224" : "#22d3ee"} stroke="#22d3ee" strokeWidth="2" />
          <circle cx={toX(iv.to)} cy={y} r="5" fill={iv.rightOpen ? "#0d1224" : "#22d3ee"} stroke="#22d3ee" strokeWidth="2" />
        </g>
      ))}
      {jumps.map((jp, i) => {
        const x1 = toX(jp.from);
        const x2 = toX(jp.to);
        const mx = (x1 + x2) / 2;
        return (
          <g key={i}>
            <path d={`M ${x1} ${y - 6} Q ${mx} ${y - 42} ${x2} ${y - 6}`} fill="none" stroke="#a78bfa" strokeWidth="2" />
            {jp.label && (
              <text x={mx} y={y - 34} textAnchor="middle" fill="#e9d5ff" fontSize="11">
                {jp.label}
              </text>
            )}
          </g>
        );
      })}
      {points.map((pt, i) => (
        <g key={i}>
          <circle cx={toX(pt.value)} cy={y} r="5.5" fill={pt.open ? "#0d1224" : "#10b981"} stroke="#10b981" strokeWidth="2" />
          {pt.label && (
            <text x={toX(pt.value)} y={y - 14} textAnchor="middle" fill="#34d399" fontSize="11" fontWeight="bold">
              {pt.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
