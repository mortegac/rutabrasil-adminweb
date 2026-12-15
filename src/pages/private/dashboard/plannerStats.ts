// Estadística de viajes creados en RutaPlanner, solo con cifras agregadas (sin nombres, correos ni teléfonos).
export interface PlannerRow {
  createdAt: string; paisOrigen?: string | null; destino: string; dias?: number | null; adultos?: number | null; ninos?: number | null;
  interesesJson?: string | null; ritmo?: string | null; nivelPresupuesto?: string | null; presupuestoTotalBRL?: number | null;
  plannerVersion?: string | null;
}

export const countBy = (values: (string | null | undefined)[]): [string, number][] => {
  const m = new Map<string, number>();
  for (const v of values) m.set(v || "Sin dato", (m.get(v || "Sin dato") ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
};

/** Viajes por mes (UTC) de los últimos `months` meses, del más viejo al más nuevo. */
export function byMonth(rows: PlannerRow[], months = 6, now = new Date()): [string, number][] {
  const keys = Array.from({ length: months }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  return keys.map((k) => [k, rows.filter((r) => r.createdAt?.slice(0, 7) === k).length]);
}

export function parseInterests(json: string | null | undefined): string[] {
  try {
    const v: unknown = JSON.parse(json ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

const avg = (nums: number[]) => (nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : 0);

export function summarize(rows: PlannerRow[], sharedInPeriod: number) {
  const people = rows.map((r) => (r.adultos ?? 0) + (r.ninos ?? 0)).filter((n) => n > 0);
  const budgets = rows.map((r) => r.presupuestoTotalBRL ?? 0).filter((n) => n > 0);
  return {
    total: rows.length,
    shared: sharedInPeriod,
    avgDays: avg(rows.map((r) => r.dias ?? 0).filter((n) => n > 0)),
    avgPeople: avg(people),
    avgBudgetBRL: avg(budgets),
    porPais: countBy(rows.map((r) => r.paisOrigen)).slice(0, 8),
    porDestino: countBy(rows.map((r) => r.destino)).slice(0, 8),
    porRitmo: countBy(rows.map((r) => r.ritmo)),
    porNivel: countBy(rows.map((r) => r.nivelPresupuesto)),
    porIntereses: countBy(rows.flatMap((r) => parseInterests(r.interesesJson))),
    porVersion: countBy(rows.map((r) => (r.plannerVersion ? `Versión ${r.plannerVersion}` : "Versión anterior"))),
    porMes: byMonth(rows),
  };
}
