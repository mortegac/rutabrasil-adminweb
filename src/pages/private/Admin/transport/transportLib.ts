import { client } from "../../../../lib/amplify-client";

// Transporte público por zona: operadores, líneas, paradas y orden de paradas (modelos Transport*).
// Etapa 1: Río de Janeiro. Solo se administran datos; el cálculo de rutas llegará después.

export const MODOS = ["METRO", "BRT", "VLT", "TREN", "BARCA", "BUS", "MIXTO", "OTRO"] as const;
export type Modo = (typeof MODOS)[number];
export const MODO_LABEL: Record<string, string> = {
  METRO: "Metro", BRT: "BRT", VLT: "VLT", TREN: "Tren", BARCA: "Barca", BUS: "Autobús", MIXTO: "Mixto", OTRO: "Otro",
};
export const TIPOS_PARADA = ["ESTACION", "TERMINAL", "PARADA", "EMBARCADERO"] as const;
export const TIPO_PARADA_LABEL: Record<string, string> = { ESTACION: "Estación", TERMINAL: "Terminal", PARADA: "Parada", EMBARCADERO: "Embarcadero" };
export const ESTADOS = ["ACTIVA", "SUSPENDIDA", "PROYECTADA"] as const;
export const ESTADO_LABEL: Record<string, string> = { ACTIVA: "Activa", SUSPENDIDA: "Suspendida", PROYECTADA: "Proyectada" };
// Las mismas zonas que usa el catálogo (Place.zona)
export const ZONAS = ["Zona Sur", "Centro", "Zona Norte", "Zona Oeste"] as const;
export const SIN_ZONA = "Sin zona";

export interface Operator {
  id: string; codigo: string; nombre: string; modo?: string | null; tipoEntidad?: string | null; sitioWeb?: string | null;
  descripcion?: string | null; tarifaTexto?: string | null; fuenteUrl?: string | null; verificadoEn?: string | null; activo?: boolean | null;
}
export interface Line {
  id: string; operatorId: string; destinoId: string; codigo: string; nombre: string; modo?: string | null; color?: string | null;
  zona?: string | null; origen?: string | null; destinoNombre?: string | null; horarioTexto?: string | null; frecuenciaTexto?: string | null;
  tarifaBRL?: number | null; estado?: string | null; notas?: string | null; fuenteUrl?: string | null; verificadoEn?: string | null; activo?: boolean | null;
}
export interface Stop {
  id: string; destinoId: string; codigo: string; nombre: string; modo?: string | null; zona?: string | null; barrio?: string | null;
  lat?: number | null; lon?: number | null; accesible?: boolean | null; fuenteUrl?: string | null; verificadoEn?: string | null; activo?: boolean | null;
  tipoParada?: string | null; direccion?: string | null; notas?: string | null; coordenadasFuente?: string | null;
  coordenadasFuenteUrl?: string | null; coordenadasVerificadas?: boolean | null; integracionesJson?: string | null;
}
export interface LineStop { id: string; lineId: string; stopId: string; orden: number; sentido?: string | null }

export const OPERATOR_FIELDS = "id codigo nombre modo tipoEntidad sitioWeb descripcion tarifaTexto fuenteUrl verificadoEn activo";
export const LINE_FIELDS = "id operatorId destinoId codigo nombre modo color zona origen destinoNombre horarioTexto frecuenciaTexto tarifaBRL estado notas fuenteUrl verificadoEn activo";
export const STOP_FIELDS = "id destinoId codigo nombre modo zona barrio lat lon accesible fuenteUrl verificadoEn activo tipoParada direccion notas coordenadasFuente coordenadasFuenteUrl coordenadasVerificadas integracionesJson";

async function gql<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const res = await (client as any).graphql({ query, variables });
  return res.data as T;
}

export async function listAll<T>(name: string, fields: string): Promise<T[]> {
  const query = `query List($nextToken: String) { ${name}(limit: 1000, nextToken: $nextToken) { items { ${fields} } nextToken } }`;
  const items: T[] = [];
  let nextToken: string | null = null;
  do {
    const data: Record<string, { items: T[]; nextToken: string | null }> = await gql(query, { nextToken });
    items.push(...data[name]!.items);
    nextToken = data[name]!.nextToken;
  } while (nextToken);
  return items;
}

export const mutate = (op: "create" | "update" | "delete", model: string, input: Record<string, unknown>) =>
  gql<Record<string, { id: string }>>(
    `mutation M($input: ${op[0]!.toUpperCase() + op.slice(1)}${model}Input!) { ${op}${model}(input: $input) { id } }`,
    { input },
  );

export interface Catalog { operators: Operator[]; lines: Line[]; stops: Stop[]; lineStops: LineStop[]; destinoId: string }

/** Carga todo el transporte del destino Río de Janeiro (slug rio-de-janeiro). */
export async function loadCatalog(): Promise<Catalog> {
  const [operators, lines, stops, lineStops, dests] = await Promise.all([
    listAll<Operator>("listTransportOperators", OPERATOR_FIELDS),
    listAll<Line>("listTransportLines", LINE_FIELDS),
    listAll<Stop>("listTransportStops", STOP_FIELDS),
    listAll<LineStop>("listTransportLineStops", "id lineId stopId orden sentido"),
    listAll<{ id: string; slug: string }>("listDestinations", "id slug"),
  ]);
  const destinoId = dests.find((d) => d.slug === "rio-de-janeiro")?.id ?? "";
  return { operators, lines, stops, lineStops, destinoId };
}

/** Líneas agrupadas por zona, en el orden del catálogo; las que no tienen zona van al final. */
export function groupByZone<T extends { zona?: string | null }>(rows: T[]): [string, T[]][] {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const z = r.zona && r.zona.trim() ? r.zona : SIN_ZONA;
    map.set(z, [...(map.get(z) ?? []), r]);
  }
  const rank = (z: string) => { const i = (ZONAS as readonly string[]).indexOf(z); return i < 0 ? ZONAS.length + (z === SIN_ZONA ? 1 : 0) : i; };
  return [...map].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0], "es"));
}

/** Paradas de una línea, en orden. */
export function stopsOfLine(lineId: string, lineStops: LineStop[], stops: Stop[]): { link: LineStop; stop: Stop }[] {
  const byId = new Map(stops.map((s) => [s.id, s]));
  return lineStops.filter((l) => l.lineId === lineId).sort((a, b) => a.orden - b.orden)
    .flatMap((link) => { const stop = byId.get(link.stopId); return stop ? [{ link, stop }] : []; });
}

export const isHttp = (v: string) => !v.trim() || /^https?:\/\//.test(v.trim());

const validCoords = (lat?: number | null, lon?: number | null): lat is number => lat != null && lon != null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
/** Enlace a Google Maps del punto; vacío si la parada no tiene coordenadas. */
export function mapsUrl(lat?: number | null, lon?: number | null): string | null {
  return validCoords(lat, lon) ? `https://www.google.com/maps/search/?api=1&query=${lat},${lon}` : null;
}
/** Mapa incrustado de OpenStreetMap centrado en el punto (sin claves ni librerías). */
export function osmEmbedUrl(lat?: number | null, lon?: number | null): string | null {
  if (!validCoords(lat, lon)) return null;
  const d = 0.006;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lon! - d},${lat - d},${lon! + d},${lat + d}&layer=mapnik&marker=${lat},${lon}`;
}
