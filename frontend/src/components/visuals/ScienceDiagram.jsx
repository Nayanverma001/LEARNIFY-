export default function ScienceDiagram({ kind = "free-body", centerLabel = "Object", forces = [], reactants = [], products = [] }) {
  if (kind === "reaction") {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: 12, borderRadius: 12, background: "#0d1224", color: "#f8fafc" }}>
        <span>{reactants.join(" + ") || "Reactants"}</span>
        <span style={{ color: "#22d3ee", fontWeight: 800 }}>⟶</span>
        <span>{products.join(" + ") || "Products"}</span>
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 320 200"
      style={{ width: "100%", maxWidth: 320, borderRadius: 12, background: "#0d1224", border: "1px solid rgba(109,93,252,0.3)" }}
      role="img"
      aria-label={`${kind} diagram`}
    >
      <rect x="125" y="75" width="70" height="50" rx="8" fill="#1e293b" stroke="#6d5dfc" strokeWidth="2" />
      <text x="160" y="105" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="bold">
        {centerLabel}
      </text>
      {forces.map((f, i) => {
        if (f.dir === "up") {
          return (
            <g key={i}>
              <line x1="160" y1="75" x2="160" y2="25" stroke="#10b981" strokeWidth="2.5" />
              <text x="168" y="34" fill="#34d399" fontSize="11">{f.label}</text>
            </g>
          );
        }
        if (f.dir === "down") {
          return (
            <g key={i}>
              <line x1="160" y1="125" x2="160" y2="175" stroke="#f59e0b" strokeWidth="2.5" />
              <text x="168" y="172" fill="#fbbf24" fontSize="11">{f.label}</text>
            </g>
          );
        }
        if (f.dir === "left") {
          return (
            <g key={i}>
              <line x1="125" y1="100" x2="45" y2="100" stroke="#ef4444" strokeWidth="2.5" />
              <text x="45" y="90" fill="#f87171" fontSize="11">{f.label}</text>
            </g>
          );
        }
        return (
          <g key={i}>
            <line x1="195" y1="100" x2="275" y2="100" stroke="#22d3ee" strokeWidth="2.5" />
            <text x="235" y="90" fill="#67e8f9" fontSize="11">{f.label}</text>
          </g>
        );
      })}
    </svg>
  );
}
