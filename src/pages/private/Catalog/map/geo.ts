// Utilidades geométricas del mapa del catálogo (sin dependencias): parseo defensivo de GeoJSON,
// envolvente convexa con margen y encuadre. Coordenadas siempre [lon, lat].
export type Pos = [number, number];
export type Ring = Pos[];
export type Geom = { type: "Polygon"; coordinates: Ring[] } | { type: "MultiPolygon"; coordinates: Ring[][] };

const isPos = (p: unknown): p is Pos =>
  Array.isArray(p) && p.length >= 2 && typeof p[0] === "number" && typeof p[1] === "number" && Number.isFinite(p[0]) && Number.isFinite(p[1]);
const isRing = (r: unknown): r is Ring => Array.isArray(r) && r.length >= 3 && r.every(isPos);

/** Acepta objeto o string JSON (hasta 2 capas de codificación) y devuelve un Polygon/MultiPolygon válido o null. */
export function parseGeometry(raw: unknown): Geom | null {
  let v: unknown = raw;
  for (let i = 0; i < 3 && typeof v === "string"; i++) {
    try { v = JSON.parse(v); } catch { return null; }
  }
  if (!v || typeof v !== "object") return null;
  let o = v as Record<string, unknown>;
  if (o.type === "Feature" && o.geometry && typeof o.geometry === "object") o = o.geometry as Record<string, unknown>;
  if (o.type === "Polygon" && Array.isArray(o.coordinates) && o.coordinates.length > 0 && o.coordinates.every(isRing)) {
    return { type: "Polygon", coordinates: (o.coordinates as Ring[]).map((r) => r.map((p) => [p[0], p[1]] as Pos)) };
  }
  if (o.type === "MultiPolygon" && Array.isArray(o.coordinates) && o.coordinates.length > 0
    && o.coordinates.every((poly) => Array.isArray(poly) && poly.length > 0 && poly.every(isRing))) {
    return { type: "MultiPolygon", coordinates: (o.coordinates as Ring[][]).map((poly) => poly.map((r) => r.map((p) => [p[0], p[1]] as Pos))) };
  }
  return null;
}

/** Casco convexo (monotone chain) sobre puntos [x, y]. */
function hull(points: Pos[]): Pos[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cross = (o: Pos, a: Pos, b: Pos) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const build = (src: Pos[]) => {
    const out: Pos[] = [];
    for (const p of src) {
      while (out.length >= 2 && cross(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...build(pts), ...build([...pts].reverse())];
}

/** Envolvente aproximada: casco convexo de círculos de `marginM` metros alrededor de cada punto. */
export function envelope(points: Pos[], marginM = 180): Geom | null {
  if (points.length === 0) return null;
  const kLat = marginM / 111320;
  const cloud: Pos[] = [];
  for (const [lon, lat] of points) {
    const kLon = kLat / Math.max(Math.cos((lat * Math.PI) / 180), 0.2);
    for (let a = 0; a < 16; a++) {
      const t = (a * Math.PI) / 8;
      cloud.push([lon + kLon * Math.cos(t), lat + kLat * Math.sin(t)]);
    }
  }
  const h = hull(cloud);
  if (h.length < 3) return null;
  return { type: "Polygon", coordinates: [[...h, h[0]!]] };
}

export type Bounds = [number, number, number, number]; // minLon, minLat, maxLon, maxLat

export function geomBounds(g: Geom): Bounds {
  const rings = g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
  let b: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const r of rings) for (const [x, y] of r) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
  return b;
}

export function mergeBounds(list: Bounds[]): Bounds | null {
  if (list.length === 0) return null;
  return list.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] as Bounds);
}

export const boundsCenter = (b: Bounds): Pos => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
