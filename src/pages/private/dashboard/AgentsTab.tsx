import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PATHS } from "../../../router/paths";
import { Bars, Metric, cardS, fmt, h2S, mutedS } from "../DashboardGeneral";
import { useAgentsData } from "../Admin/agents/useAgentsData";
import { formatDateTime, formatDuration, parseStringArray, stateLabel, type AgentRun } from "../Admin/agents/agentsShared";

const grid = { display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginBottom: 16 } as const;
const thS: React.CSSProperties = { textAlign: "left", padding: "9px 10px", borderBottom: "1px solid #edf1ee", fontSize: 11, color: "#71837a", textTransform: "uppercase" };
const tdS: React.CSSProperties = { textAlign: "left", padding: "9px 10px", borderBottom: "1px solid #edf1ee", fontSize: 13, verticalAlign: "top" };
const RANGES = [{ d: 7, l: "7 días" }, { d: 30, l: "30 días" }, { d: 90, l: "90 días" }];

const errorsOf = (r: AgentRun) => parseStringArray(r.erroresJson);
const hasProblem = (r: AgentRun) => r.estado !== "COMPLETADO" || errorsOf(r).length > 0;

/** Estadística de ejecución de los agentes; destaca las ejecuciones con errores o no ejecutadas. */
export default function AgentsTab() {
  const { agents, runs, loading } = useAgentsData();
  const [days, setDays] = useState(30);

  const s = useMemo(() => {
    const since = Date.now() - days * 86_400_000;
    const inRange = runs.filter((r) => new Date(r.fechaEjecucion).getTime() >= since);
    const bad = inRange.filter(hasProblem).sort((a, b) => b.fechaEjecucion.localeCompare(a.fechaEjecucion));
    const byAgent = agents.map((a) => {
      const rs = inRange.filter((r) => r.agentId === a.id);
      const fails = rs.filter(hasProblem).length;
      return { a, total: rs.length, fails, last: rs.map((r) => r.fechaEjecucion).sort().at(-1) ?? a.ultimaEjecucion };
    }).sort((x, y) => y.fails - x.fails || y.total - x.total);
    const estados = Object.entries(inRange.reduce<Record<string, number>>((m, r) => ({ ...m, [stateLabel(r.estado)]: (m[stateLabel(r.estado)] ?? 0) + 1 }), {}));
    const agentsInProblem = byAgent.filter((x) => x.fails > 0 || (x.a.ultimoEstado && x.a.ultimoEstado !== "COMPLETADO")).length;
    const dur = inRange.map((r) => r.duracionMs ?? 0).filter(Boolean);
    return { inRange, bad, byAgent, estados: estados as [string, number][], agentsInProblem, avg: dur.length ? dur.reduce((x, y) => x + y, 0) / dur.length : 0 };
  }, [agents, runs, days]);

  if (loading) return <p role="status" style={{ color: "#5a7566" }}>Cargando ejecuciones…</p>;
  const pct = s.inRange.length ? Math.round((s.bad.length / s.inRange.length) * 100) : 0;

  return (
    <>
      <div role="group" aria-label="Rango" style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {RANGES.map((r) => (
          <button key={r.d} type="button" aria-pressed={days === r.d} onClick={() => setDays(r.d)}
            style={{ padding: "6px 14px", borderRadius: 20, border: "1px solid #009D91", cursor: "pointer", fontWeight: 600, background: days === r.d ? "#009D91" : "white", color: days === r.d ? "white" : "#064E3B" }}>{r.l}</button>
        ))}
        <Link to={PATHS.ADMIN_AGENTES} style={{ marginLeft: "auto", alignSelf: "center", color: "#009D91", fontWeight: 600, fontSize: 13 }}>Ir a Agentes →</Link>
      </div>
      <div style={grid}>
        <Metric label="Ejecuciones" value={fmt(s.inRange.length)} desc={`últimos ${days} días · ${agents.length} agentes`} />
        <div style={{ ...cardS, borderColor: s.bad.length ? "#e0a3a3" : "#e1e8e3", background: s.bad.length ? "#fdf3f3" : "white" }}>
          <div style={mutedS}>Con errores o no ejecutadas</div>
          <div style={{ fontSize: 28, fontWeight: 750, margin: "9px 0", color: s.bad.length ? "#a32121" : "#18352d" }}>{fmt(s.bad.length)}</div>
          <span style={mutedS}>{pct}% de las ejecuciones</span>
        </div>
        <Metric label="Agentes con problemas" value={fmt(s.agentsInProblem)} desc="errores en el rango o último estado distinto de Completado" />
        <Metric label="Duración promedio" value={formatDuration(s.avg)} desc="por ejecución" />
      </div>

      <div style={{ ...cardS, marginBottom: 16, borderColor: s.bad.length ? "#e0a3a3" : "#e1e8e3" }}>
        <h2 style={{ ...h2S, color: s.bad.length ? "#a32121" : "#18352d" }}>Ejecuciones con problemas</h2>
        {s.bad.length === 0 ? <p style={mutedS}>Sin problemas en el rango.</p> : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={thS}>Fecha</th><th style={thS}>Agente</th><th style={thS}>Estado</th><th style={thS}>Origen</th><th style={thS}>Detalle</th></tr></thead>
              <tbody>
                {s.bad.slice(0, 50).map((r) => {
                  const errs = errorsOf(r);
                  return (
                    <tr key={r.id} style={{ background: r.estado === "COMPLETADO" ? "#fffaf0" : "#fdf3f3" }}>
                      <td style={tdS}>{formatDateTime(r.fechaEjecucion)}</td>
                      <td style={tdS}><b>{r.agenteNombre ?? r.agenteCodigo ?? r.agentId}</b></td>
                      <td style={{ ...tdS, color: "#a32121", fontWeight: 700 }}>{stateLabel(r.estado)}</td>
                      <td style={tdS}>{r.origen ?? "—"}</td>
                      <td style={tdS}>{errs.length ? errs.slice(0, 2).map((e, i) => <div key={i}>{e.slice(0, 200)}</div>) : (r.resumen ?? "—")}{errs.length > 2 && <span style={mutedS}>+{errs.length - 2} más</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {s.bad.length > 50 && <p style={mutedS}>Mostrando las 50 más recientes de {s.bad.length}.</p>}
          </div>
        )}
      </div>

      <div style={{ ...grid, gridTemplateColumns: "1fr 2fr" }}>
        <div style={cardS}><h2 style={h2S}>Ejecuciones por estado</h2><Bars items={s.estados} /></div>
        <div style={cardS}>
          <h2 style={h2S}>Por agente</h2>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={thS}>Agente</th><th style={thS}>Ejecuciones</th><th style={thS}>Con problemas</th><th style={thS}>Última</th><th style={thS}>Último estado</th></tr></thead>
              <tbody>
                {s.byAgent.map(({ a, total, fails, last }) => (
                  <tr key={a.id} style={{ background: fails ? "#fdf3f3" : undefined }}>
                    <td style={tdS}>{a.nombre}{a.activo === false && <span style={mutedS}> (inactivo)</span>}</td>
                    <td style={tdS}>{total}</td>
                    <td style={{ ...tdS, color: fails ? "#a32121" : undefined, fontWeight: fails ? 700 : 400 }}>{fails}</td>
                    <td style={tdS}>{formatDateTime(last)}</td>
                    <td style={tdS}>{stateLabel(a.ultimoEstado)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
