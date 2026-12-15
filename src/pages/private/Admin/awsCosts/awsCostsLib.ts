// Lógica pura de la página Costos AWS: formatos es-CL, variación mensual, simulador y lectura de `detail`.
// Montos en USD sin impuestos; se convierten con el dólar que escribe la persona.

export interface Snapshot {
  period: string;
  computedAt: string | null;
  billTotal: number | null;
  usuarioCost: number | null;
  itinerarioCost: number | null;
  fixedCost: number | null;
  unattributedCost: number | null;
  perUsuario: number | null;
  perItinerario: number | null;
  usuariosActivos: number | null;
  itinerarios: number | null;
  forecastCurrentMonth: number | null;
  detail: string | null;
}

export const DEFAULT_RATE = 1000;

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

function group(intText: string): string {
  return intText.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatNumber(v: number, decimals = 0): string {
  const fixed = Math.abs(v).toFixed(decimals);
  const [int, dec] = fixed.split(".");
  const negative = v < 0 && Number(fixed) !== 0;
  return `${negative ? "-" : ""}${group(int!)}${dec ? `,${dec}` : ""}`;
}

/** USD → "CLP n"; un decimal cuando el monto es menor a 10. */
export function formatClp(usd: number | null | undefined, rate: number): string {
  if (!finite(usd)) return "—";
  const clp = usd * rate;
  return `CLP ${formatNumber(clp, Math.abs(clp) > 0 && Math.abs(clp) < 10 ? 1 : 0)}`;
}

export const formatClpAmount = (clp: number | null | undefined): string => (finite(clp) ? `CLP ${formatNumber(clp)}` : "—");

export function formatPercent(ratio: number | null | undefined): string {
  if (!finite(ratio)) return "—";
  const pct = ratio * 100;
  return `${formatNumber(pct, Math.abs(pct) > 0 && Math.abs(pct) < 1 ? 2 : 1)}%`;
}

export const ratioOf = (n: number | null | undefined, d: number | null | undefined): number | null =>
  finite(n) && finite(d) && d > 0 ? n / d : null;

export const sanitizeRate = (x: number): number => (Number.isFinite(x) && x > 0 ? x : DEFAULT_RATE);

export function parseCount(text: string): number {
  const n = parseInt(text, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const PERIOD = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function monthName(period: string): string {
  const m = PERIOD.exec(period);
  return m ? MONTHS[Number(m[2]) - 1]! : period;
}
export function monthTitle(period: string): string {
  const m = PERIOD.exec(period);
  return m ? `${monthName(period).replace(/^./, (c) => c.toUpperCase())} ${m[1]}` : period;
}
export function monthShort(period: string): string {
  const m = PERIOD.exec(period);
  return m ? monthName(period).slice(0, 3).replace(/^./, (c) => c.toUpperCase()) : period;
}

/** Mes calendario anterior (no se salta meses faltantes). */
export function prevPeriod(period: string): string | null {
  const m = PERIOD.exec(period);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function deltaText(cur: number | null, prev: number | null | undefined, prevPeriodKey: string | null): string {
  if (!finite(cur) || !finite(prev) || prev === 0 || !prevPeriodKey) return "sin datos del mes anterior";
  const p = Math.round(((cur - prev) / Math.abs(prev)) * 100);
  const mes = monthName(prevPeriodKey);
  if (p === 0) return `= sin cambio vs ${mes}`;
  return `${p > 0 ? "▲" : "▼"} ${Math.abs(p)}% vs ${mes}`;
}

// ── detail ────────────────────────────────────────────────────────────
export interface ListPrice { billTotal: number; lambdaBilled: number; lambdaList: number; buckets: { usuario: number; itinerario: number; fixed: number } }

function detailOf(snapshot: Pick<Snapshot, "detail">): Record<string, unknown> | unknown[] | null {
  const raw = snapshot.detail as unknown;
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function listPriceOf(snapshot: Pick<Snapshot, "detail">): ListPrice | null {
  const d = detailOf(snapshot);
  const lp = d && !Array.isArray(d) ? (d.listPrice as Record<string, unknown> | undefined) : undefined;
  const b = lp?.buckets as Record<string, unknown> | undefined;
  if (!lp || !b) return null;
  const nums = [lp.billTotal, lp.lambdaBilled, lp.lambdaList, b.usuario, b.itinerario, b.fixed];
  if (!nums.every(finite)) return null;
  return lp as unknown as ListPrice;
}

const SERVICE_LABELS: Record<string, string> = {
  "AWS Amplify": "Publicación de las aplicaciones web (Amplify)",
  "Amazon Cognito": "Accesos de usuarios del admin (Cognito)",
  AmazonCloudWatch: "Monitoreo, alarmas y registros (CloudWatch)",
  "AWS Secrets Manager": "Claves y secretos",
  CodeBuild: "Pipelines de despliegue (CodeBuild)",
  "AWS CodeBuild": "Pipelines de despliegue (CodeBuild)",
  "Amazon Simple Storage Service": "Almacenamiento (S3)",
  "Amazon Route 53": "DNS (Route 53)",
  "AWS AppSync": "API del admin y del planner (AppSync)",
  "Amazon DynamoDB": "Base de datos (DynamoDB)",
  "AWS Lambda": "Funciones (Lambda)",
  "AWS Key Management Service": "Cifrado (KMS)",
  "Amazon CloudFront": "Distribución web (CloudFront)",
  "Amazon Simple Email Service": "Correo transaccional (SES)",
  "Amazon EventBridge": "Programación de tareas (EventBridge)",
  "AWS Cost Explorer": "Consultas de costos (Cost Explorer)",
};

/** Costo fijo por servicio, de mayor a menor. `detail` puede venir como texto, objeto o directamente el arreglo de líneas. */
export function fixedLinesOf(snapshot: Pick<Snapshot, "detail">): { label: string; usd: number }[] {
  const d = detailOf(snapshot);
  const lines = Array.isArray(d) ? d : d && Array.isArray(d.lines) ? d.lines : [];
  const byLabel = new Map<string, number>();
  for (const l of lines as { service?: unknown; split?: { fixed?: unknown } }[]) {
    const fixed = l?.split?.fixed;
    if (!finite(fixed) || fixed <= 0 || typeof l.service !== "string") continue;
    const label = SERVICE_LABELS[l.service] ?? l.service;
    byLabel.set(label, (byLabel.get(label) ?? 0) + fixed);
  }
  return [...byLabel].map(([label, usd]) => ({ label, usd })).sort((a, b) => b.usd - a.usd);
}

// ── simulador ─────────────────────────────────────────────────────────
interface SimRow { fixedCost: number | null; perUsuario: number | null; perItinerario: number | null; usuariosActivos: number | null; itinerarios: number | null }

/** Costo mensual estimado para una cantidad de usuarios activos, al ritmo de itinerarios por usuario del mes. */
export function simulateUsd(row: SimRow, users: number): number {
  const perUserItineraries = ratioOf(row.itinerarios, row.usuariosActivos) ?? 0;
  return (row.fixedCost ?? 0) + users * ((row.perUsuario ?? 0) + perUserItineraries * (row.perItinerario ?? 0));
}

/** Misma fila con Lambda a precio lista: cada cubo se divide entre el mismo conductor. */
export function listPriceRow(row: SimRow, lp: ListPrice): SimRow {
  return {
    ...row,
    fixedCost: lp.buckets.fixed,
    perUsuario: ratioOf(lp.buckets.usuario, row.usuariosActivos),
    perItinerario: ratioOf(lp.buckets.itinerario, row.itinerarios),
  };
}
