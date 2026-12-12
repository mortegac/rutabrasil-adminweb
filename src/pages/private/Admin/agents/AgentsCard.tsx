import { Eye } from "lucide-react";
import Badge from "../../../../components/ui/Badge";
import Switch from "./Switch";
import { STATE_VARIANT, formatDateTime, relativeTime, stateLabel, type Agent } from "./agentsShared";

interface Props {
  agents: readonly Agent[];
  loading: boolean;
  togglingIds: ReadonlySet<string>;
  onToggle: (agent: Agent, next: boolean) => void;
  onView: (agent: Agent) => void;
}

const thS: React.CSSProperties = {
  padding: "10px 16px", textAlign: "left", fontSize: 11, fontWeight: 700,
  color: "#72847c", textTransform: "uppercase", letterSpacing: "0.06em", whiteSpace: "nowrap",
};
const tdS: React.CSSProperties = { padding: "11px 16px", fontSize: 14, color: "#18372e" };

export default function AgentsCard({ agents, loading, togglingIds, onToggle, onView }: Props) {
  const sorted = [...agents].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  return (
    <div style={{ background: "white", border: "1px solid #e8e4da", borderRadius: 16, overflow: "hidden", marginBottom: 20 }}>
      <div style={{ padding: "20px 20px 14px" }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "#064E3B" }}>Agentes</h2>
        <p style={{ margin: "2px 0 0", fontSize: 13, color: "#72847c" }}>Todos los agentes configurados, sin filtro de fechas</p>
      </div>
      {loading ? (
        <div style={{ textAlign: "center", padding: 32, color: "#5a7566" }}>Cargando...</div>
      ) : sorted.length === 0 ? (
        <div style={{ textAlign: "center", padding: 32, color: "#5a7566" }}>No hay agentes configurados.</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderTop: "1px solid #edf1ee", borderBottom: "1px solid #edf1ee" }}>
                {["Agente", "Categoría", "Frecuencia", "Última ejecución", "Encendido", "Acciones"].map((h) => <th key={h} style={thS}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {sorted.map((a) => (
                <tr key={a.id} style={{ borderTop: "1px solid #edf1ee" }}>
                  <td style={tdS}><div style={{ fontWeight: 600, color: "#064E3B" }}>{a.nombre}</div></td>
                  <td style={{ ...tdS, color: "#5a7566" }}>{a.categoria || "—"}</td>
                  <td style={tdS}>
                    <div>{a.frecuencia || "—"}</div>
                    {a.cron && <code style={{ fontSize: 12, color: "#5a7566", fontFamily: "ui-monospace, monospace" }}>{a.cron}</code>}
                  </td>
                  <td style={tdS}>
                    <div title={formatDateTime(a.ultimaEjecucion)} style={{ fontSize: 13, color: "#5a7566" }}>{relativeTime(a.ultimaEjecucion)}</div>
                    {a.ultimoEstado && <Badge variant={STATE_VARIANT[a.ultimoEstado] ?? "neutral"}>{stateLabel(a.ultimoEstado)}</Badge>}
                  </td>
                  <td style={tdS}>
                    <Switch checked={!!a.activo} disabled={togglingIds.has(a.id)} label={`${a.activo ? "Apagar" : "Encender"} ${a.nombre}`}
                      onChange={(next) => onToggle(a, next)} />
                  </td>
                  <td style={tdS}>
                    <button onClick={() => onView(a)} aria-label={`Ver ${a.nombre}`}
                      style={{ padding: "6px 10px", background: "#e6f4f3", border: "none", borderRadius: 6, cursor: "pointer", color: "#009D91", display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600 }}>
                      <Eye size={14} /> Ver
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
