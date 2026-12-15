import type { EstadoAlta } from "../../../types/schema";
import { ESTADO_BADGE, ESTADO_LABEL, estadoOf, td, th } from "./partnersShared";

export function EstadoBadge({ record }: { record: { estado?: EstadoAlta | null } }) {
  const estado = estadoOf(record);
  const b = ESTADO_BADGE[estado];
  return <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 700, background: b.bg, color: b.color, whiteSpace: "nowrap" }}>{ESTADO_LABEL[estado]}</span>;
}

export function Table({ head, empty, rows }: { head: string[]; empty: string; rows: { key: string; cells: React.ReactNode[] }[] }) {
  return (
    <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: "#F2E5C8" }}>{head.map((h) => <th key={h} style={th}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={head.length} style={{ padding: 32, textAlign: "center", color: "#5a7566", fontSize: 14 }}>{empty}</td></tr>
          ) : rows.map((r, i) => (
            <tr key={r.key} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
              {r.cells.map((c, j) => <td key={head[j]} style={td}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
