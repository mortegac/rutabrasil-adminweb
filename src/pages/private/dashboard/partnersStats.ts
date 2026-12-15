// Estadística de RutaPartners y RutaBusiness a partir de las solicitudes (sin datos personales).
interface Row { createdAt: string; estado?: string | null; validado?: boolean | null; pais?: string | null; tipoPerfil?: string | null; tipo?: string | null; plan?: string | null }

const countBy = (values: (string | null | undefined)[]): [string, number][] => {
  const m = new Map<string, number>();
  for (const v of values) m.set(v || "Sin dato", (m.get(v || "Sin dato") ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
};

/** Solicitudes por mes (UTC) de los últimos `months` meses, del más viejo al más nuevo. */
export function byMonth(rows: Row[], months = 6, now = new Date()): { label: string; count: number }[] {
  const keys = Array.from({ length: months }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  return keys.map((k) => ({ label: k, count: rows.filter((r) => r.createdAt?.slice(0, 7) === k).length }));
}

export function summarize(rows: Row[], estadoLabel: (e: string) => string) {
  const estados = countBy(rows.map((r) => estadoLabel(r.estado ?? "PENDIENTE")));
  return {
    total: rows.length,
    pendientes: rows.filter((r) => (r.estado ?? "PENDIENTE") === "PENDIENTE").length,
    validados: rows.filter((r) => r.validado === true).length,
    estados,
    porMes: byMonth(rows),
  };
}

export const porPais = (rows: Row[]) => countBy(rows.map((r) => r.pais)).slice(0, 8);
export const porPerfil = (rows: Row[]) => countBy(rows.map((r) => r.tipoPerfil));
export const porTipo = (rows: Row[]) => countBy(rows.map((r) => r.tipo));
export const porPlan = (rows: Row[]) => countBy(rows.map((r) => r.plan));
