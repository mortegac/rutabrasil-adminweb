// Filas diarias que guarda el agente cloudflare-usage. `detail` llega como texto JSON.
export interface Metric { key: string; label: string; used: number; limit: number | null; unit: string; note?: string }
export interface Product { id: string; name: string; plan: string; metrics: Metric[]; costUSD: number }
export interface Alert { product: string; metric: string; level: "warning" | "critical"; text: string }
export interface Detail {
  products: Product[]; alerts: Alert[]; challengesByDay: Record<string, number>; challengesByHost: Record<string, number>;
  limitsReviewed?: string; costNote?: string;
}
export interface Snapshot { day: string; computedAt: string | null; costUSD: number | null; alertCount: number | null; detail: string | null }

export const QUERY = `query CloudflareSnapshots { cloudflareSnapshots { day computedAt costUSD alertCount detail } }`;

/** Texto JSON → detalle; cualquier dato roto da null en vez de romper la página. */
export function parseDetail(text: string | null | undefined): Detail | null {
  if (!text) return null;
  try {
    const d = JSON.parse(text) as Partial<Detail>;
    if (!d || !Array.isArray(d.products)) return null;
    return {
      products: d.products, alerts: Array.isArray(d.alerts) ? d.alerts : [],
      challengesByDay: d.challengesByDay ?? {}, challengesByHost: d.challengesByHost ?? {},
      limitsReviewed: d.limitsReviewed, costNote: d.costNote,
    };
  } catch {
    return null;
  }
}

export type Level = "ok" | "warning" | "critical";
export const WARN = 0.7;
export const CRIT = 0.9;

export function levelOf(used: number, limit: number | null): Level {
  if (!limit || limit <= 0) return "ok";
  const s = used / limit;
  return s >= CRIT ? "critical" : s >= WARN ? "warning" : "ok";
}

/** 0–100 para la barra; sin límite = 0. */
export const percent = (used: number, limit: number | null): number => (limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0);

export const COLORS: Record<Level, { bar: string; text: string }> = {
  ok: { bar: "#009D91", text: "#00776e" },
  warning: { bar: "#FFC928", text: "#8a5a00" },
  critical: { bar: "#c0392b", text: "#a3281c" },
};

/** Una serie ordenada por día, rellenando con 0 los días sin datos entre el primero y el último. */
export function dailySeries(byDay: Record<string, number>): { day: string; count: number }[] {
  const days = Object.keys(byDay).sort();
  if (!days.length) return [];
  const out: { day: string; count: number }[] = [];
  const end = new Date(`${days[days.length - 1]}T12:00:00Z`);
  for (let d = new Date(`${days[0]}T12:00:00Z`); d <= end; d = new Date(d.getTime() + 86_400_000)) {
    const key = d.toISOString().slice(0, 10);
    out.push({ day: key, count: byDay[key] ?? 0 });
  }
  return out;
}

export const dayLabel = (iso: string) => iso.slice(5).split("-").reverse().join("-");
