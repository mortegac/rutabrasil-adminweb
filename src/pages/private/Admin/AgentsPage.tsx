import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Eye } from "lucide-react";
import { client } from "../../../lib/amplify-client";
import SlideOver from "../../../components/ui/SlideOver";
import Badge from "../../../components/ui/Badge";
import DateRangeFilters from "../../../components/ui/DateRangeFilters";
import FilterField from "../../../components/ui/FilterField";
import StatCards from "../../../components/ui/StatCards";
import DayGroupedTable from "../../../components/ui/DayGroupedTable";
import { filterControlStyle, filterSelectStyle } from "../../../components/ui/filterStyles";
import { useDateRange } from "../../../hooks/useDateRange";
import { countBy, topLine } from "../../../lib/dateRange";
import AgentsCard from "./agents/AgentsCard";
import AgentDetail from "./agents/AgentDetail";
import RunDetail from "./agents/RunDetail";
import { useAgentsData } from "./agents/useAgentsData";
import {
  STATE_LABELS, STATE_VARIANT, UPDATE_AGENT, formatDuration, formatTime, signed, stateLabel,
  type Agent, type AgentRun,
} from "./agents/agentsShared";

// Agentes automáticos (modelos Agent / AgentRun) y su historial de ejecuciones.

const COLUMNS = ["Agente", "Categoría", "Hora", "Origen", "Registros", "Duración", "Estado", "Acciones"];
const tdS: React.CSSProperties = { padding: "11px 16px", fontSize: 14, color: "#5a7566" };

function recordsCell(r: AgentRun): string {
  if (r.registrosAntes == null || r.registrosDespues == null) return "—";
  return `${r.registrosAntes} → ${r.registrosDespues} (${signed(r.registrosDespues - r.registrosAntes)})`;
}

export default function AgentsPage() {
  const dates = useDateRange();
  const { agents, setAgents, runs, loading, reload } = useAgentsData();
  const [search, setSearch] = useState("");
  const [filterAgent, setFilterAgent] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterState, setFilterState] = useState("");
  const [runDetail, setRunDetail] = useState<AgentRun | null>(null);
  const [agentDetailId, setAgentDetailId] = useState<string | null>(null);
  const [toggling, setToggling] = useState<ReadonlySet<string>>(new Set());

  const agentsById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const categories = useMemo(() => [...new Set(agents.map((a) => a.categoria).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b, "es")), [agents]);
  const agentDetail = agentDetailId ? agentsById.get(agentDetailId) ?? null : null;

  const inRange = useMemo(() => {
    if (!dates.range) return [];
    const from = new Date(dates.range.from).getTime();
    const to = new Date(dates.range.to).getTime();
    return runs.filter((r) => {
      const t = new Date(r.fechaEjecucion).getTime();
      return t >= from && t <= to;
    });
  }, [runs, dates.range]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inRange.filter((r) => {
      const cat = agentsById.get(r.agentId)?.categoria ?? "";
      const matchQ = !q || (r.agenteNombre ?? "").toLowerCase().includes(q) || (r.agenteCodigo ?? "").toLowerCase().includes(q) || (r.resumen ?? "").toLowerCase().includes(q);
      return matchQ && (!filterAgent || r.agentId === filterAgent) && (!filterCategory || cat === filterCategory) && (!filterState || r.estado === filterState);
    });
  }, [inRange, search, filterAgent, filterCategory, filterState, agentsById]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const ok = filtered.filter((r) => r.estado === "COMPLETADO").length;
    const errs = filtered.filter((r) => r.estado === "COMPLETADO_CON_ERRORES").length;
    const skipped = filtered.filter((r) => r.estado === "NO_EJECUTADO").length;
    const scope = agents.filter((a) => (!filterAgent || a.id === filterAgent) && (!filterCategory || a.categoria === filterCategory));
    const on = scope.filter((a) => a.activo);
    return [
      { label: "Ejecuciones", value: total, detail: `${dates.desde} → ${dates.hasta}` },
      { label: "Completadas", value: ok, detail: `${total ? Math.round((ok / total) * 100) : 0}% del total` },
      { label: "Con errores", value: errs, detail: `No ejecutadas ${skipped}` },
      { label: "Agentes encendidos", value: `${on.length} de ${scope.length}`, detail: topLine(countBy(on, (a) => a.categoria)) },
    ];
  }, [filtered, agents, filterAgent, filterCategory, dates.desde, dates.hasta]);

  async function handleToggle(agent: Agent, next: boolean) {
    const patch = (value: boolean) => setAgents((prev) => prev.map((a) => (a.id === agent.id ? { ...a, activo: value } : a)));
    setToggling((prev) => new Set([...prev, agent.id]));
    patch(next);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: UPDATE_AGENT, variables: { input: { id: agent.id, activo: next } } });
      toast.success(`${agent.nombre} ${next ? "encendido" : "apagado"}`);
    } catch {
      patch(!next);
      toast.error(`No se pudo ${next ? "encender" : "apagar"} ${agent.nombre}. Inténtalo de nuevo.`);
    } finally {
      setToggling((prev) => new Set([...prev].filter((id) => id !== agent.id)));
    }
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Agentes</h1>
        <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>Agentes automáticos y su historial de ejecuciones</p>
      </div>

      <DateRangeFilters range={dates}>
        <FilterField label="Agente" htmlFor="filtro-agente">
          <select id="filtro-agente" value={filterAgent} onChange={(e) => setFilterAgent(e.target.value)} style={filterSelectStyle}>
            <option value="">Todos los agentes</option>
            {agents.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
        </FilterField>
        <FilterField label="Categoría" htmlFor="filtro-categoria">
          <select id="filtro-categoria" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} style={filterSelectStyle}>
            <option value="">Todas las categorías</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </FilterField>
        <FilterField label="Estado" htmlFor="filtro-estado">
          <select id="filtro-estado" value={filterState} onChange={(e) => setFilterState(e.target.value)} style={filterSelectStyle}>
            <option value="">Todos los estados</option>
            {Object.entries(STATE_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </FilterField>
        <FilterField label="Buscar" htmlFor="filtro-buscar" grow>
          <input id="filtro-buscar" type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Agente, código o resumen..." style={{ ...filterControlStyle, width: "100%" }} />
        </FilterField>
      </DateRangeFilters>

      <StatCards cards={stats} />

      <AgentsCard agents={agents} loading={loading} togglingIds={toggling} onToggle={(a, n) => void handleToggle(a, n)} onView={(a) => setAgentDetailId(a.id)} />

      <DayGroupedTable
        title="Ejecuciones"
        subtitle="De la más reciente a la más antigua, agrupadas por día de ejecución"
        columns={COLUMNS}
        rows={filtered}
        getKey={(r) => r.id}
        getDate={(r) => r.fechaEjecucion}
        noun={{ singular: "ejecución", plural: "ejecuciones" }}
        loading={loading}
        emptyMessage={dates.error ? "Corrige el rango de fechas para ver las ejecuciones." : "No hay ejecuciones en el rango de fechas y filtros seleccionados."}
        renderCells={(r) => (
          <>
            <td style={tdS}>
              <div style={{ fontWeight: 600, color: "#064E3B" }}>{r.agenteNombre || "—"}</div>
              <div style={{ fontSize: 12, color: "#72847c", fontFamily: "ui-monospace, monospace" }}>{r.agenteCodigo || ""}</div>
            </td>
            <td style={tdS}>{agentsById.get(r.agentId)?.categoria || "—"}</td>
            <td style={{ ...tdS, whiteSpace: "nowrap" }}>{formatTime(r.fechaEjecucion)}</td>
            <td style={tdS}>{r.origen === "MANUAL" ? "Manual" : r.origen === "CRON" ? "Programado" : "—"}</td>
            <td style={{ ...tdS, whiteSpace: "nowrap" }}>{recordsCell(r)}</td>
            <td style={{ ...tdS, whiteSpace: "nowrap" }}>{formatDuration(r.duracionMs)}</td>
            <td style={tdS}><Badge variant={STATE_VARIANT[r.estado] ?? "neutral"}>{stateLabel(r.estado)}</Badge></td>
            <td style={tdS}>
              <button onClick={() => setRunDetail(r)} aria-label="Ver detalle de la ejecución"
                style={{ padding: "6px 10px", background: "#e6f4f3", border: "none", borderRadius: 6, cursor: "pointer", color: "#009D91", display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600 }}>
                <Eye size={14} /> Ver
              </button>
            </td>
          </>
        )}
      />

      <SlideOver open={!!runDetail} onClose={() => setRunDetail(null)} title={runDetail?.agenteNombre ?? "Ejecución"} width={520}>
        {runDetail && <RunDetail run={runDetail} />}
      </SlideOver>
      <SlideOver open={!!agentDetail} onClose={() => setAgentDetailId(null)} title={agentDetail?.nombre ?? "Agente"} width={520}>
        {agentDetail && <AgentDetail key={agentDetail.id} agent={agentDetail} onExecuted={reload} />}
      </SlideOver>
    </div>
  );
}
