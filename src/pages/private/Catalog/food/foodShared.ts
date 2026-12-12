// Tipos, parsers defensivos y helpers del catálogo de gastronomía y vida nocturna.

export const FOOD_TIPOS = [
  "RESTAURANTE", "BAR", "BOTECO", "PUB", "CAFE", "CHURRASCARIA",
  "COMIDA_RAPIDA", "QUIOSCO", "MERCADO", "VIDA_NOCTURNA", "MUSICA_EN_VIVO",
] as const;

export const FOOD_TIPO_LABEL: Record<string, string> = {
  RESTAURANTE: "Restaurante", BAR: "Bar", BOTECO: "Boteco", PUB: "Pub", CAFE: "Café",
  CHURRASCARIA: "Churrascaria", COMIDA_RAPIDA: "Comida rápida", QUIOSCO: "Quiosco",
  MERCADO: "Mercado", VIDA_NOCTURNA: "Vida nocturna", MUSICA_EN_VIVO: "Música en vivo",
};

export const FOOD_TIPO_BADGE: Record<string, { bg: string; color: string }> = {
  RESTAURANTE:    { bg: "#fee2e2", color: "#b91c1c" },
  BAR:            { bg: "#ede9fe", color: "#6d28d9" },
  BOTECO:         { bg: "#ffedd5", color: "#c2410c" },
  PUB:            { bg: "#F2E5C8", color: "#064E3B" },
  CAFE:           { bg: "#fef3c7", color: "#92400e" },
  CHURRASCARIA:   { bg: "#fecaca", color: "#991b1b" },
  COMIDA_RAPIDA:  { bg: "#FFC928", color: "#064E3B" },
  QUIOSCO:        { bg: "#e6f4f3", color: "#009D91" },
  MERCADO:        { bg: "#dcfce7", color: "#15803d" },
  VIDA_NOCTURNA:  { bg: "#e0e7ff", color: "#3730a3" },
  MUSICA_EN_VIVO: { bg: "#fce7f3", color: "#be185d" },
};

export interface FoodVenue {
  id: string;
  destinoId: string;
  nombre: string;
  tipo: string;
  cocina?: string | null;
  descripcion?: string | null;
  zona?: string | null;
  sector?: string | null;
  ciudad?: string | null;
  direccion?: string | null;
  lat?: number | null;
  lon?: number | null;
  telefonosJson?: unknown;
  redesJson?: unknown;
  sitioWeb?: string | null;
  horarios?: string | null;
  pagosJson?: unknown;
  reservaUrl?: string | null;
  menuUrl?: string | null;
  platosJson?: unknown;
  precioDesayunoBRL?: number | null;
  precioAlmuerzoBRL?: number | null;
  precioCenaBRL?: number | null;
  rangoPrecio?: string | null;
  descuentosJson?: unknown;
  imagenesJson?: unknown;
  premiosJson?: unknown;
  fuentesJson?: unknown;
  verificadoEn?: string | null;
  createdAt?: string | null;
}

export const Q_FOOD_VENUES = `
  query ListFoodVenues($nextToken: String) {
    listFoodVenues(limit: 1000, nextToken: $nextToken) {
      items {
        id destinoId nombre tipo cocina descripcion zona sector ciudad direccion lat lon
        telefonosJson redesJson sitioWeb horarios pagosJson reservaUrl menuUrl platosJson
        precioDesayunoBRL precioAlmuerzoBRL precioCenaBRL rangoPrecio descuentosJson
        imagenesJson premiosJson fuentesJson verificadoEn createdAt
      }
      nextToken
    }
  }
`;

function parseRaw(v: unknown): unknown {
  if (typeof v !== "string") return v;
  try { return JSON.parse(v); } catch { return null; }
}

export function parseList(v: unknown): unknown[] {
  const p = parseRaw(v);
  return Array.isArray(p) ? p : [];
}

export function parseStrings(v: unknown): string[] {
  return parseList(v).filter((x): x is string => typeof x === "string" && x.trim() !== "");
}

export function parseObject(v: unknown): Record<string, string> {
  const p = parseRaw(v);
  if (!p || typeof p !== "object" || Array.isArray(p)) return {};
  return Object.fromEntries(Object.entries(p).filter(([, val]) => typeof val === "string")) as Record<string, string>;
}

export function parseDescuentos(v: unknown): { dia: string; detalle: string }[] {
  return parseList(v).flatMap((x) => {
    if (!x || typeof x !== "object") return [];
    const o = x as Record<string, unknown>;
    const dia = typeof o.dia === "string" ? o.dia : "";
    const detalle = typeof o.detalle === "string" ? o.detalle : "";
    return dia || detalle ? [{ dia, detalle }] : [];
  });
}

/** Devuelve la URL solo si es http/https; si no, null. */
export function safeUrl(v: unknown): string | null {
  if (typeof v !== "string") return null;
  try {
    const u = new URL(v.trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch { return null; }
}

export function money(v: number | null | undefined): string {
  return v == null ? "—" : `R$ ${Math.round(v)}`;
}

export function hasPremios(v: FoodVenue): boolean {
  return parseList(v.premiosJson).length > 0;
}

export function mapsUrl(v: FoodVenue): string | null {
  if (v.lat != null && v.lon != null) return `https://www.google.com/maps/search/?api=1&query=${v.lat},${v.lon}`;
  if (v.direccion) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.direccion} ${v.ciudad ?? ""}`.trim())}`;
  return null;
}
