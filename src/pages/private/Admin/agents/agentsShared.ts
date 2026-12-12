// Tipos, consultas GraphQL y helpers de parseo de la página de Agentes.

export interface Agent {
  id: string;
  codigo: string;
  nombre: string;
  descripcion?: string | null;
  categoria?: string | null;
  cron?: string | null;
  frecuencia?: string | null;
  condicion?: string | null;
  tablasJson?: string | null;
  registrosAntesJson?: string | null;
  registrosDespuesJson?: string | null;
  planContingencia?: string | null;
  activo?: boolean | null;
  usaIA?: boolean | null;
  modeloIA?: string | null;
  maxTokens?: number | null;
  ultimaEjecucion?: string | null;
  ultimoEstado?: string | null;
  createdAt?: string | null;
}

export interface AgentRun {
  id: string;
  agentId: string;
  agenteCodigo?: string | null;
  agenteNombre?: string | null;
  fechaEjecucion: string;
  origen?: string | null;
  estado: string;
  registrosAntes?: number | null;
  registrosDespues?: number | null;
  detalleTablasJson?: string | null;
  erroresJson?: string | null;
  resumen?: string | null;
  duracionMs?: number | null;
  tokensEntrada?: number | null;
  tokensSalida?: number | null;
}

export interface TableDetail {
  tabla: string;
  antes: number;
  despues: number;
  diferencia: number;
}

export const AGENT_FIELDS = `
  id codigo nombre descripcion categoria cron frecuencia condicion tablasJson
  registrosAntesJson registrosDespuesJson planContingencia activo usaIA modeloIA
  maxTokens ultimaEjecucion ultimoEstado createdAt
`;

export const RUN_FIELDS = `
  id agentId agenteCodigo agenteNombre fechaEjecucion origen estado registrosAntes
  registrosDespues detalleTablasJson erroresJson resumen duracionMs tokensEntrada tokensSalida
`;

export const LIST_AGENTS = `
  query ListAgents($limit: Int, $nextToken: String) {
    listAgents(limit: $limit, nextToken: $nextToken) { items { ${AGENT_FIELDS} } nextToken }
  }
`;

export const LIST_RUNS = `
  query ListAgentRuns($limit: Int, $nextToken: String) {
    listAgentRuns(limit: $limit, nextToken: $nextToken) { items { ${RUN_FIELDS} } nextToken }
  }
`;

export const UPDATE_AGENT = `
  mutation UpdateAgent($input: UpdateAgentInput!) {
    updateAgent(input: $input) { id activo }
  }
`;

export const RUN_AGENT = `
  mutation RunAgent($agentId: ID!) {
    runAgent(agentId: $agentId) { estado resumen }
  }
`;

export const STATE_LABELS: Record<string, string> = {
  COMPLETADO: "Completado",
  COMPLETADO_CON_ERRORES: "Completado con errores",
  NO_EJECUTADO: "No ejecutado",
};

export const STATE_VARIANT: Record<string, "success" | "warning" | "neutral"> = {
  COMPLETADO: "success",
  COMPLETADO_CON_ERRORES: "warning",
  NO_EJECUTADO: "neutral",
};

export const stateLabel = (s?: string | null) => (s ? STATE_LABELS[s] ?? s : "—");

function parseJson(raw: string | null | undefined): unknown {
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export function parseStringArray(raw: string | null | undefined): string[] {
  const v = parseJson(raw);
  return Array.isArray(v) ? v.map((x) => String(x)) : [];
}

export function parseCounts(raw: string | null | undefined): Record<string, number> {
  const v = parseJson(raw);
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return Object.fromEntries(
    Object.entries(v as Record<string, unknown>).map(([k, n]) => [k, Number(n) || 0]),
  );
}

export function parseTableDetails(raw: string | null | undefined): TableDetail[] {
  const v = parseJson(raw);
  if (!Array.isArray(v)) return [];
  return v
    .filter((r): r is Record<string, unknown> => !!r && typeof r === "object")
    .map((r) => {
      const antes = Number(r.antes) || 0;
      const despues = Number(r.despues) || 0;
      return { tabla: String(r.tabla ?? "—"), antes, despues, diferencia: r.diferencia == null ? despues - antes : Number(r.diferencia) || 0 };
    });
}

export const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export function formatDuration(ms?: number | null): string {
  if (ms == null) return "—";
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
}

export function relativeTime(iso?: string | null, now: number = Date.now()): string {
  if (!iso) return "Nunca";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const min = Math.floor((now - t) / 60000);
  if (min < 1) return "Hace un momento";
  if (min < 60) return `Hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Hace ${h} h`;
  const d = Math.floor(h / 24);
  return d < 7 ? `Hace ${d} d` : formatDateTime(iso);
}
