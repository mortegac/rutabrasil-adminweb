// Utilidades de fechas locales compartidas por las listas con filtro DESDE / HASTA.

const pad = (n: number) => String(n).padStart(2, "0");

/** Fecha local como YYYY-MM-DD (valor de <input type="date">). */
export function toDateInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Rango por defecto: hoy menos un mes → hoy más un día. */
export function defaultDateRange(now: Date = new Date()): { desde: string; hasta: string } {
  const from = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return { desde: toDateInput(from), hasta: toDateInput(to) };
}

function parseLocal(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export interface IsoRange {
  from: string;
  to: string;
}

/** [DESDE 00:00:00.000 local, HASTA 23:59:59.999 local] en ISO UTC. */
export function toIsoRange(desde: string, hasta: string): IsoRange | null {
  const a = parseLocal(desde);
  const b = parseLocal(hasta);
  if (!a || !b) return null;
  const end = new Date(b.getFullYear(), b.getMonth(), b.getDate(), 23, 59, 59, 999);
  return { from: a.toISOString(), to: end.toISOString() };
}

/** Mensaje de error específico por campo (o null si el rango es válido). */
export function validateDateRange(desde: string, hasta: string): string | null {
  if (!desde) return "DESDE está vacío: elige una fecha de inicio.";
  if (!hasta) return "HASTA está vacío: elige una fecha de término.";
  if (!parseLocal(desde)) return "DESDE no es una fecha válida: elige una fecha del calendario.";
  if (!parseLocal(hasta)) return "HASTA no es una fecha válida: elige una fecha del calendario.";
  if (desde > hasta) return "DESDE no puede ser posterior a HASTA: elige una fecha de inicio igual o anterior a la de término.";
  return null;
}

/** Clave de día local (YYYY-MM-DD) de un timestamp ISO. */
export function localDayKey(iso: string): string {
  return toDateInput(new Date(iso));
}

/** "Miércoles, 25 de noviembre de 2026" a partir de una clave YYYY-MM-DD. */
export function formatDayLong(key: string): string {
  const d = parseLocal(key);
  if (!d) return key;
  const text = new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
  // "miércoles, 25 de noviembre de 2026" → capitaliza la primera letra
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface DayGroup<T> {
  key: string;
  rows: T[];
}

/** Agrupa por día local; ordena por createdAt descendente (más nuevo primero). */
export function groupByDay<T>(rows: readonly T[], getDate: (row: T) => string): DayGroup<T>[] {
  const sorted = [...rows].sort((a, b) => getDate(b).localeCompare(getDate(a)));
  const groups: DayGroup<T>[] = [];
  for (const row of sorted) {
    const key = localDayKey(getDate(row));
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      groups[groups.length - 1] = { key, rows: [...last.rows, row] };
    } else {
      groups.push({ key, rows: [row] });
    }
  }
  return groups;
}

/** Conteos por categoría ordenados de mayor a menor (empates alfabéticos). */
export function countBy<T>(rows: readonly T[], getKey: (row: T) => string | null | undefined): { name: string; count: number }[] {
  const map = new Map<string, number>();
  for (const r of rows) {
    const k = (getKey(r) ?? "").trim();
    if (k) map.set(k, (map.get(k) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es"));
}

/** "Chile 12 · Argentina 8 · Uruguay 3" (top n). */
export function topLine(counts: { name: string; count: number }[], n = 3): string {
  return counts.length === 0 ? "Sin datos" : counts.slice(0, n).map((c) => `${c.name} ${c.count}`).join(" · ");
}
