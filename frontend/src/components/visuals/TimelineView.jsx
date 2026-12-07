export default function TimelineView({ events = [] }) {
  return (
    <div style={{ display: "grid", gap: 10, borderLeft: "2px solid var(--primary, #6d5dfc)", paddingLeft: 14 }}>
      {events.map((ev, i) => (
        <div key={i} style={{ display: "grid", gap: 2 }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: "var(--primary, #6d5dfc)" }}>{ev.date}</span>
          <strong style={{ fontSize: 14 }}>{ev.title}</strong>
          {ev.detail && <span style={{ fontSize: 13, opacity: 0.85 }}>{ev.detail}</span>}
        </div>
      ))}
    </div>
  );
}
