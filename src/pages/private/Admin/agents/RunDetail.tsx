import Badge from "../../../../components/ui/Badge";
import { STATE_VARIANT, formatDateTime, formatDuration, parseStringArray, parseTableDetails, signed, stateLabel, type AgentRun } from "./agentsShared";

const labelS: React.CSSProperties = { margin: "14px 0 4px", fontSize: 11, fontWeight: 700, color: "#72847c", textTransform: "uppercase", letterSpacing: "0.06em" };
const cell: React.CSSProperties = { padding: "6px 8px", textAlign: "right" };

export default function RunDetail({ run }: { run: AgentRun }) {
  const tablas = parseTableDetails(run.detalleTablasJson);
  const errores = parseStringArray(run.erroresJson);
  const hasTokens = run.tokensEntrada != null || run.tokensSalida != null;
  return (
    <div style={{ fontSize: 14, color: "#18372e" }}>
      <p style={{ margin: "0 0 4px" }}><b>Agente:</b> {run.agenteNombre || "—"} {run.agenteCodigo && <code style={{ fontFamily: "ui-monospace, monospace", color: "#5a7566" }}>({run.agenteCodigo})</code>}</p>
      <p style={{ margin: "0 0 4px" }}><b>Fecha:</b> {formatDateTime(run.fechaEjecucion)} · <b>Origen:</b> {run.origen === "MANUAL" ? "Manual" : run.origen === "CRON" ? "Programado" : "—"}</p>
      <p style={{ margin: "0 0 4px" }}><b>Estado:</b> <Badge variant={STATE_VARIANT[run.estado] ?? "neutral"}>{stateLabel(run.estado)}</Badge></p>
      <p style={{ margin: 0 }}><b>Duración:</b> {formatDuration(run.duracionMs)}</p>

      <p style={labelS}>Resumen</p>
      <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{run.resumen || "Sin resumen."}</p>

      <p style={labelS}>Tablas</p>
      {tablas.length === 0 ? <p style={{ margin: 0, color: "#5a7566" }}>Sin detalle por tabla.</p> : (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ color: "#72847c" }}>
            <th style={{ ...cell, textAlign: "left" }}>Tabla</th><th style={cell}>Antes</th><th style={cell}>Después</th><th style={cell}>Diferencia</th>
          </tr></thead>
          <tbody>
            {tablas.map((t) => (
              <tr key={t.tabla} style={{ borderTop: "1px solid #edf1ee" }}>
                <td style={{ ...cell, textAlign: "left", fontFamily: "ui-monospace, monospace" }}>{t.tabla}</td>
                <td style={cell}>{t.antes}</td><td style={cell}>{t.despues}</td><td style={cell}>{signed(t.diferencia)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {errores.length > 0 && (
        <>
          <p style={labelS}>Errores</p>
          <ul role="alert" style={{ margin: 0, padding: "10px 12px 10px 28px", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, color: "#b91c1c", fontSize: 13 }}>
            {errores.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </>
      )}

      {hasTokens && (
        <p style={{ margin: "14px 0 0", fontSize: 13, color: "#5a7566" }}>
          Tokens: {run.tokensEntrada ?? 0} de entrada · {run.tokensSalida ?? 0} de salida
        </p>
      )}
    </div>
  );
}
