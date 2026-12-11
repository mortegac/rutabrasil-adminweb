export interface StatCard {
  label: string;
  value: string | number;
  detail: string;
}

/** Fila de 4 tarjetas de resumen: 1 col móvil, 2 tablet, 4 escritorio. */
export default function StatCards({ cards }: { cards: readonly StatCard[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" style={{ marginBottom: 20 }}>
      {cards.map((c) => (
        <div key={c.label} style={{ background: "white", border: "1px solid #e8e4da", borderRadius: 16, padding: 20, minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#72847c", textTransform: "uppercase", letterSpacing: "0.06em" }}>{c.label}</div>
          <div style={{ fontSize: 32, fontWeight: 800, color: "#064E3B", lineHeight: 1.15, margin: "6px 0 4px" }}>{c.value}</div>
          <div style={{ fontSize: 12, color: "#72847c", overflowWrap: "anywhere" }}>{c.detail}</div>
        </div>
      ))}
    </div>
  );
}
