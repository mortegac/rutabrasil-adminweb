import { useEffect, useMemo, useState } from "react";
import { client } from "../../../lib/amplify-client";

// Mapa SVG ilustrado e interactivo de la ciudad/zona seleccionada, generado
// desde los datos reales (placesByDestino → lat/lon). Dibuja mar, tierra con
// playa, relieve montañoso, parques y los atractivos turísticos como PINES con
// ícono según su tipo; los landmarks (ATRACCION) muestran su nombre y al pasar
// el mouse / hacer clic aparece una tarjeta con el detalle. Funciona para los 38
// destinos sin mapas dibujados a mano.

const LIST_PLACES = `
  query PlacesByDestino($destinoId: ID!) {
    placesByDestino(destinoId: $destinoId, limit: 200) {
      items { id nombre tipo zona lat lon costoAccesoBRL destacado }
    }
  }
`;

interface CityPlace {
  id: string; nombre: string; tipo: string; zona?: string | null;
  lat?: number | null; lon?: number | null; costoAccesoBRL?: number | null; destacado?: string | null;
}
interface Props {
  destinoId: string;
  destinoNombre: string;
  onOpenCatalog?: () => void;
}

const TIPO_COLOR: Record<string, string> = {
  PLAYA: "#0e9e92", SECTOR: "#b9872f", MUSEO: "#7c5cd6", ATRACCION: "#e8721f", PARQUE: "#2e9e5b",
};
const TIPO_LABEL: Record<string, string> = {
  PLAYA: "Playa", SECTOR: "Sector", MUSEO: "Museo", ATRACCION: "Atracción", PARQUE: "Parque",
};
const ZONA_FILLS = ["#0e9e9216", "#ffc92820", "#7c5cd614", "#e8721f16", "#2e9e5b16", "#4a6fa516", "#c2578114"];
const ZONA_STROKES = ["#0e9e92", "#c9a21f", "#7c5cd6", "#e8721f", "#2e9e5b", "#4a6fa5", "#c25781"];

type Pt = { x: number; y: number };

// Casco convexo (monotone chain)
function hull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length <= 2) return pts;
  const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Pt[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (const p of [...pts].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

// Nube alrededor de cada punto para dar cuerpo al casco con pocos lugares
function cloud(points: Pt[], r: number): Pt[] {
  const out: Pt[] = [];
  for (const p of points)
    for (let a = 0; a < 10; a++)
      out.push({ x: p.x + r * Math.cos((a * Math.PI) / 5), y: p.y + r * Math.sin((a * Math.PI) / 5) });
  return out;
}

// Path suave cerrado por los puntos medios del casco
function blobPath(h: Pt[]): string {
  if (h.length < 3) return "";
  const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  let d = `M ${mid(h[h.length - 1], h[0]).x} ${mid(h[h.length - 1], h[0]).y}`;
  for (let i = 0; i < h.length; i++) {
    const next = h[(i + 1) % h.length];
    const m = mid(h[i], next);
    d += ` Q ${h[i].x} ${h[i].y} ${m.x} ${m.y}`;
  }
  return d + " Z";
}

const W = 680, H = 520, PAD = 78;

// Semilla determinista por destino (sin Math.random: render estable)
function seeded(id: string) {
  let h = 2166136261;
  for (const c of id) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h = Math.imul(h ^ (h >>> 13), 3266489917);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// ── Íconos por tipo (dibujados en origen, blancos, ~±7) ──────────────────────
function Glyph({ tipo }: { tipo: string }) {
  const w = { stroke: "white", strokeWidth: 1.6, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (tipo) {
    case "PLAYA": // sombrilla + ola
      return <g>
        <path d="M-6 -1 Q-6 -8 0 -8 Q6 -8 6 -1 Z" fill="white" />
        <path d="M0 -1 L1 6" {...w} />
        <path d="M-5 7 q2 -2 4 0 t4 0" {...w} strokeWidth={1.3} />
      </g>;
    case "ATRACCION": // estrella (landmark destacado)
      return <path d="M0 -7.5 L2.1 -2.3 L7.3 -2.1 L3.2 1.2 L4.6 6.3 L0 3.3 L-4.6 6.3 L-3.2 1.2 L-7.3 -2.1 L-2.1 -2.3 Z" fill="white" />;
    case "MUSEO": // frontón con columnas
      return <g>
        <path d="M-7 -3 L0 -8 L7 -3 Z" fill="white" />
        <path d="M-5 -3 V4 M0 -3 V4 M5 -3 V4" {...w} />
        <path d="M-7 5 H7" {...w} strokeWidth={1.8} />
      </g>;
    case "PARQUE": // árbol
      return <g>
        <circle cx="0" cy="-2" r="4.6" fill="white" />
        <path d="M0 2 V7" {...w} strokeWidth={2} />
      </g>;
    default: // SECTOR: edificios
      return <g>
        <rect x="-6" y="-2" width="4.5" height="9" rx="0.6" fill="white" />
        <rect x="0.5" y="-6" width="5" height="13" rx="0.6" fill="white" />
      </g>;
  }
}

// Montaña con dos caras (sol + sombra) para dar relieve
const Mountain = ({ x, y, w, h, light, dark }: { x: number; y: number; w: number; h: number; light: string; dark: string }) => (
  <g>
    <path d={`M${x - w} ${y} L${x} ${y - h} L${x + w} ${y} Z`} fill={dark} />
    <path d={`M${x - w} ${y} L${x} ${y - h} L${x - w * 0.15} ${y} Z`} fill={light} />
    {h > 34 && <path d={`M${x} ${y - h} l-4 8 l6 -2 l-3 7`} stroke="#ffffff" strokeWidth="1.4" fill="none" opacity="0.7" strokeLinejoin="round" />}
  </g>
);
const Palm = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} opacity="0.95">
    <path d="M0 0 C1 -6 1 -12 0 -16" stroke="#8a6a3e" strokeWidth="2" fill="none" strokeLinecap="round" />
    <path d="M0 -16 C-6 -20 -12 -20 -16 -17 M0 -16 C6 -20 12 -20 16 -17 M0 -16 C-3 -23 -8 -26 -13 -26 M0 -16 C3 -23 8 -26 13 -26"
      stroke="#2e9e5b" strokeWidth="2" fill="none" strokeLinecap="round" />
  </g>
);

export default function DestinationCityMap({ destinoId, destinoNombre, onOpenCatalog }: Props) {
  const [places, setPlaces] = useState<CityPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setSelected(null); setHovered(null);
    (async () => {
      setLoading(true);
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const res = await (client as any).graphql({ query: LIST_PLACES, variables: { destinoId } });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (alive) setPlaces(((res as any).data?.placesByDestino?.items ?? []) as CityPlace[]);
      } catch {
        if (alive) setPlaces([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [destinoId]);

  const model = useMemo(() => {
    const located = places.filter((p) => typeof p.lat === "number" && typeof p.lon === "number");
    if (located.length === 0) return null;

    const lats = located.map((p) => p.lat!), lons = located.map((p) => p.lon!);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLon = Math.min(...lons), maxLon = Math.max(...lons);
    const kx = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180));
    const spanX = Math.max((maxLon - minLon) * kx, 0.004);
    const spanY = Math.max(maxLat - minLat, 0.004);
    const scale = Math.min((W - 2 * PAD) / spanX, (H - 2 * PAD) / spanY);
    const ox = (W - spanX * scale) / 2, oy = (H - spanY * scale) / 2;
    const proj = (lat: number, lon: number): Pt => ({
      x: ox + ((lon - minLon) * kx) * scale,
      y: oy + (maxLat - lat) * scale,
    });

    // Numeración estable por zona y nombre
    const sorted = [...located].sort((a, b) =>
      (a.zona ?? "").localeCompare(b.zona ?? "", "es") || a.nombre.localeCompare(b.nombre, "es"));
    const pts = sorted.map((p) => proj(p.lat!, p.lon!));

    // Anti-solape de pines (relajación de pares) + línea guía si se desplaza
    const R = 15, MIN = R * 2 + 4;
    const pos = pts.map((p) => ({ ...p }));
    for (let it = 0; it < 80; it++) {
      let moved = false;
      for (let i = 0; i < pos.length; i++)
        for (let j = i + 1; j < pos.length; j++) {
          const dx = pos[j].x - pos[i].x, dy = pos[j].y - pos[i].y;
          const d = Math.hypot(dx, dy) || 0.001;
          if (d < MIN) {
            const push = (MIN - d) / 2, ux = dx / d, uy = dy / d;
            pos[i].x -= ux * push; pos[i].y -= uy * push;
            pos[j].x += ux * push; pos[j].y += uy * push;
            moved = true;
          }
        }
      if (!moved) break;
    }
    for (const p of pos) {
      p.x = Math.min(W - 20, Math.max(20, p.x));
      p.y = Math.min(H - 26, Math.max(30, p.y));
    }

    // Tierra (casco holgado) + silueta de playa
    const landHull = hull(cloud(pts, 72));
    const land = blobPath(landHull);
    const inLand = (x: number, y: number) => {
      let inside = false;
      for (let i = 0, j = landHull.length - 1; i < landHull.length; j = i++) {
        const xi = landHull[i].x, yi = landHull[i].y, xj = landHull[j].x, yj = landHull[j].y;
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    };

    // Zonas
    const zonaNames = [...new Set(sorted.map((p) => p.zona ?? "Sin zona"))];
    const zonas = zonaNames.map((z, zi) => {
      const zpts = sorted.map((p, i) => ({ p, pt: pts[i] })).filter(({ p }) => (p.zona ?? "Sin zona") === z);
      const c = {
        x: zpts.reduce((s, { pt }) => s + pt.x, 0) / zpts.length,
        y: zpts.reduce((s, { pt }) => s + pt.y, 0) / zpts.length,
      };
      const topY = Math.min(...zpts.map(({ pt }) => pt.y));
      return {
        nombre: z, count: zpts.length,
        path: blobPath(hull(cloud(zpts.map(({ pt }) => pt), 40))),
        cx: c.x, cy: c.y, lx: c.x, ly: topY - 30,
        fill: ZONA_FILLS[zi % ZONA_FILLS.length], stroke: ZONA_STROKES[zi % ZONA_STROKES.length],
      };
    });
    // Anti-solape de etiquetas de zona
    const zl = zonas.map((z) => ({ x: z.lx, y: z.ly, w: z.nombre.length * 7.5 }));
    for (let it = 0; it < 50; it++) {
      let moved = false;
      for (let i = 0; i < zl.length; i++)
        for (let j = i + 1; j < zl.length; j++) {
          const dx = Math.abs(zl[j].x - zl[i].x), dy = zl[j].y - zl[i].y;
          if (dx < (zl[i].w + zl[j].w) / 2 && Math.abs(dy) < 17) {
            const push = (17 - Math.abs(dy)) / 2 + 1;
            if (dy >= 0) { zl[i].y -= push; zl[j].y += push; } else { zl[i].y += push; zl[j].y -= push; }
            moved = true;
          }
        }
      if (!moved) break;
    }
    zonas.forEach((z, i) => {
      z.lx = Math.min(W - z.nombre.length * 4, Math.max(z.nombre.length * 4, zl[i].x));
      z.ly = Math.min(H - 10, Math.max(20, zl[i].y));
    });

    // Parques (bosque) + relieve montañoso determinista
    const parquePts = sorted.map((p, i) => ({ p, pt: pts[i] })).filter(({ p }) => p.tipo === "PARQUE").map(({ pt }) => pt);
    const bosque = parquePts.length ? blobPath(hull(cloud(parquePts, 34))) : "";
    const rnd = seeded(destinoId);
    const cx0 = pts.reduce((s2, p) => s2 + p.x, 0) / pts.length;
    const cy0 = pts.reduce((s2, p) => s2 + p.y, 0) / pts.length;
    const mountains: { x: number; y: number; w: number; h: number }[] = [];
    for (let tries = 0; tries < 120 && mountains.length < 7; tries++) {
      const x = cx0 + (rnd() - 0.5) * (W * 0.55);
      const y = cy0 - 4 + (rnd() - 0.5) * (H * 0.46);
      const w2 = 18 + rnd() * 24;
      if (inLand(x, y) && inLand(x - w2 * 0.6, y) && inLand(x + w2 * 0.6, y)) {
        mountains.push({ x, y, w: w2, h: 20 + rnd() * 32 });
      }
    }
    mountains.sort((a, b) => a.y - b.y);
    const playas = sorted.map((p, i) => ({ p, pt: pts[i] })).filter(({ p }) => p.tipo === "PLAYA");
    const palms = playas.slice(0, 4).map(({ pt }, i2) => ({ x: pt.x + (i2 % 2 ? 24 : -24), y: pt.y - 6 }));

    // Sol en el rincón de mar más alejado de la tierra
    const corners = [{ x: 60, y: 60 }, { x: W - 60, y: 60 }, { x: 60, y: H - 70 }, { x: W - 60, y: H - 70 }];
    const sun = corners.map((c) => ({ c, d: Math.hypot(c.x - cx0, c.y - cy0) })).sort((a, b) => b.d - a.d)[0].c;

    const markers = sorted.map((p, i) => ({
      place: p, n: i + 1, x: pos[i].x, y: pos[i].y, ox: pts[i].x, oy: pts[i].y,
      displaced: Math.hypot(pos[i].x - pts[i].x, pos[i].y - pts[i].y) > 6,
      color: TIPO_COLOR[p.tipo] ?? "#0e9e92",
      landmark: p.tipo === "ATRACCION",
    }));

    // Nombres de landmarks sin solape: colocación greedy (encima del pin),
    // evitando chocar con otros nombres y con las etiquetas de zona.
    type Box = { x: number; y: number; w: number; h: number };
    const overlaps = (a: Box, b: Box) =>
      Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 3 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + 3;
    const placed: Box[] = zonas.map((z) => ({ x: z.lx, y: z.ly - 5, w: z.nombre.length * 7.5, h: 15 }));
    const nameLabels: { id: string; text: string; x: number; y: number }[] = [];
    for (const m of markers.filter((mm) => mm.landmark)) {
      const text = m.place.nombre.length > 24 ? m.place.nombre.slice(0, 23) + "…" : m.place.nombre;
      const box: Box = { x: m.x, y: m.y - 15 - 9, w: text.length * 5.7 + 6, h: 14 };
      if (box.x - box.w / 2 < 4 || box.x + box.w / 2 > W - 4 || box.y < 16) continue;
      if (placed.some((b) => overlaps(box, b))) continue;
      placed.push(box);
      nameLabels.push({ id: m.place.id, text, x: box.x, y: box.y + 4 });
    }

    return { land, zonas, markers, nameLabels, sorted, bosque, mountains, palms, sun, sinCoords: places.length - located.length };
  }, [places, destinoId]);

  const active = hovered ?? selected;
  const activeMarker = model?.markers.find((m) => m.place.id === active) ?? null;

  return (
    <div style={{ background: "#e4f1f7", border: "1px solid #c7dde8", borderRadius: 14, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div>
          <div style={{ fontWeight: 800, color: "#064E3B", fontSize: 18 }}>{destinoNombre}</div>
          <div style={{ fontSize: 12, color: "#4a6b7a" }}>
            {model ? `${model.markers.length} atractivos · ${model.zonas.length} zonas` : ""}
            {model && model.sinCoords > 0 ? ` · ${model.sinCoords} sin coordenadas` : ""}
          </div>
        </div>
        {onOpenCatalog && (
          <button onClick={onOpenCatalog}
            style={{ padding: "8px 14px", background: "#064E3B", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 12 }}>
            Ver catálogo →
          </button>
        )}
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: 70, color: "#4a6b7a" }}>Generando mapa…</div>
      ) : !model ? (
        <div style={{ textAlign: "center", padding: 70, color: "#4a6b7a" }}>Este destino no tiene lugares con coordenadas.</div>
      ) : (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block", borderRadius: 10, boxShadow: "inset 0 0 0 1px #ffffff40" }}
            role="img" aria-label={`Mapa de atractivos de ${destinoNombre}`}
            onClick={() => setSelected(null)}>
            <defs>
              <linearGradient id="mar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#cdebf6" /><stop offset="1" stopColor="#7db8d6" />
              </linearGradient>
              <radialGradient id="sol" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="#fff0b8" /><stop offset="1" stopColor="#ffd24a" />
              </radialGradient>
              <filter id="pinsh" x="-40%" y="-40%" width="180%" height="180%">
                <feDropShadow dx="0" dy="1.5" stdDeviation="1.5" floodColor="#113" floodOpacity="0.28" />
              </filter>
            </defs>

            {/* Mar + olas */}
            <rect width={W} height={H} fill="url(#mar)" rx="10" />
            {[0.16, 0.34, 0.6, 0.82].map((f, i) => (
              <path key={f} d={`M${(i % 2) * -40} ${H * f} q 34 -8 68 0 t 68 0 t 68 0 t 68 0 t 68 0 t 68 0 t 68 0 t 68 0 t 68 0 t 68 0 t 68 0`}
                stroke="#ffffff55" strokeWidth="1.6" fill="none" />
            ))}
            {/* Sol */}
            <g transform={`translate(${model.sun.x} ${model.sun.y})`} opacity="0.9">
              {Array.from({ length: 12 }).map((_, i) => (
                <line key={i} x1="0" y1="0" x2={26 * Math.cos((i * Math.PI) / 6)} y2={26 * Math.sin((i * Math.PI) / 6)} stroke="#ffd24a" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
              ))}
              <circle r="15" fill="url(#sol)" />
            </g>

            {/* Tierra: halo de playa + relleno */}
            <path d={model.land} fill="none" stroke="#fdf0c6" strokeWidth="16" strokeLinejoin="round" />
            <path d={model.land} fill="#efe6cb" stroke="#d8ceac" strokeWidth="1.5" />
            {/* Verde base de parques */}
            {model.bosque && <path d={model.bosque} fill="#5aa86f" opacity="0.4" />}
            {/* Relieve montañoso */}
            {model.mountains.map((m2, i2) => <Mountain key={i2} x={m2.x} y={m2.y} w={m2.w} h={m2.h} light="#79bd82" dark="#3f8f5f" />)}
            {model.bosque && <path d={model.bosque} fill="#3f8f5f" opacity="0.18" />}

            {/* Zonas (manchas punteadas) */}
            {model.zonas.map((z) => {
              const on = activeMarker && (activeMarker.place.zona ?? "Sin zona") === z.nombre;
              return <path key={z.nombre} d={z.path} fill={z.fill} stroke={z.stroke}
                strokeWidth={on ? 2.4 : 1.5} strokeDasharray="6 4" opacity={on ? 1 : 0.9} />;
            })}

            {/* Pines de atractivos */}
            {model.markers.map((m) => {
              const isActive = active === m.place.id;
              const headR = (m.landmark ? 15 : 13) * (isActive ? 1.18 : 1);
              return (
                <g key={m.place.id}
                  onMouseEnter={() => setHovered(m.place.id)} onMouseLeave={() => setHovered(null)}
                  onClick={(e) => { e.stopPropagation(); setSelected(m.place.id); }}
                  style={{ cursor: "pointer" }}>
                  {m.displaced && <line x1={m.ox} y1={m.oy} x2={m.x} y2={m.y + headR} stroke={m.color} strokeWidth="1" opacity="0.45" />}
                  <ellipse cx={m.x} cy={m.y + headR + 5} rx={headR * 0.6} ry="2.5" fill="#113" opacity="0.18" />
                  {/* cuerpo del pin (gota) */}
                  <path d={`M${m.x} ${m.y + headR + 7} L${m.x - headR * 0.52} ${m.y + headR * 0.5} L${m.x + headR * 0.52} ${m.y + headR * 0.5} Z`} fill={m.color} filter="url(#pinsh)" />
                  <circle cx={m.x} cy={m.y} r={headR} fill={m.color} stroke="white" strokeWidth={isActive ? 3 : 2.3} filter="url(#pinsh)" />
                  {m.landmark && <circle cx={m.x} cy={m.y} r={headR + 3} fill="none" stroke="#ffc928" strokeWidth="2" opacity={isActive ? 1 : 0.8} />}
                  <g transform={`translate(${m.x} ${m.y}) scale(${(headR / 13) * 0.92})`}><Glyph tipo={m.place.tipo} /></g>
                  {/* número en badge */}
                  <circle cx={m.x + headR * 0.75} cy={m.y - headR * 0.75} r="7.5" fill="white" stroke={m.color} strokeWidth="1.5" />
                  <text x={m.x + headR * 0.75} y={m.y - headR * 0.75 + 3.2} textAnchor="middle" fontSize="9.5" fontWeight="800" fill={m.color}>{m.n}</text>
                  <title>{`${m.n} · ${m.place.nombre} (${TIPO_LABEL[m.place.tipo] ?? m.place.tipo})`}</title>
                </g>
              );
            })}

            {/* Nombres de landmarks sin solape (el activo lo muestra la tarjeta) */}
            {model.nameLabels.filter((l) => active !== l.id).map((l) => (
              <text key={`n-${l.id}`} x={l.x} y={l.y} textAnchor="middle"
                fontSize="10.5" fontWeight="800" fill="#1e3a4a" stroke="#ffffff" strokeWidth="3" paintOrder="stroke" style={{ pointerEvents: "none" }}>
                {l.text}
              </text>
            ))}

            {/* Etiquetas de zona (capa superior) */}
            {model.zonas.map((z) => (
              <text key={`z-${z.nombre}`} x={z.lx} y={z.ly} textAnchor="middle" fontSize="12.5" fontWeight="800"
                fill={z.stroke} stroke="#ffffff" strokeWidth="4" paintOrder="stroke" letterSpacing="1" style={{ pointerEvents: "none" }}>
                {z.nombre.toUpperCase()}
              </text>
            ))}

            {/* Decoraciones */}
            {model.palms.map((pa, i2) => <Palm key={i2} x={pa.x} y={pa.y} />)}
            {/* Velero */}
            <g transform={`translate(${W - 52} ${H - 58})`} opacity="0.9">
              <path d="M-11 6 L11 6 L7 11 L-7 11 Z" fill="#064E3B" />
              <path d="M0 6 V-16 M0 -16 C7 -10 9 -3 0 4" stroke="#064E3B" strokeWidth="1.6" fill="#ffc928" />
              <path d="M0 -14 C-6 -9 -7 -3 0 3" fill="#ffffff" stroke="#064E3B" strokeWidth="1.2" />
            </g>
            {/* Rosa de los vientos */}
            <g transform={`translate(40 ${H - 44})`} opacity="0.85">
              <circle r="15" fill="#ffffffcc" stroke="#064E3B" strokeWidth="1.2" />
              <path d="M0 -12 L3 0 L0 12 L-3 0 Z" fill="#e8721f" />
              <path d="M-12 0 L0 3 L12 0 L0 -3 Z" fill="#064E3B" />
              <text x="0" y="-17" textAnchor="middle" fontSize="9" fontWeight="800" fill="#064E3B">N</text>
            </g>

            {/* Cartel del destino */}
            <g>
              <rect x="14" y="14" width={Math.min(320, 30 + destinoNombre.length * 11)} height="36" rx="8" fill="#ffffffee" stroke="#064E3B" strokeWidth="1.5" />
              <text x="30" y="38" fontSize="16" fontWeight="800" fill="#064E3B">{destinoNombre}</text>
            </g>
            {/* Rótulo del océano */}
            <text x="24" y={H - 16} fontSize="15" fontStyle="italic" fontWeight="700" fill="#ffffffcc" letterSpacing="1">Océano Atlántico</text>

            {/* Tarjeta flotante del atractivo activo */}
            {activeMarker && (() => {
              const m = activeMarker;
              const name = m.place.nombre;
              const cw = Math.max(150, Math.min(260, name.length * 6.8 + 30));
              const ch = 48;
              let cx = Math.min(W - cw / 2 - 6, Math.max(cw / 2 + 6, m.x));
              let cy = m.y - 15 - 14 - ch; // arriba del pin
              if (cy < 6) cy = m.y + 15 + 14;
              const cost = (m.place.costoAccesoBRL ?? 0) === 0 ? "Acceso gratuito" : `Acceso R$ ${m.place.costoAccesoBRL}`;
              return (
                <g style={{ pointerEvents: "none" }}>
                  <rect x={cx - cw / 2} y={cy} width={cw} height={ch} rx="9" fill="#ffffff" stroke={m.color} strokeWidth="1.8" filter="url(#pinsh)" />
                  <text x={cx - cw / 2 + 12} y={cy + 20} fontSize="12.5" fontWeight="800" fill="#18352d">
                    {name.length > 30 ? name.slice(0, 29) + "…" : name}
                  </text>
                  <text x={cx - cw / 2 + 12} y={cy + 37} fontSize="10.5" fill={m.color} fontWeight="700">
                    {`${m.n} · ${TIPO_LABEL[m.place.tipo] ?? m.place.tipo} · ${cost}`}
                  </text>
                </g>
              );
            })()}
          </svg>

          {/* Leyenda de tipos con ícono */}
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", margin: "14px 2px 12px" }}>
            {Object.entries(TIPO_COLOR).map(([t, c]) => (
              <span key={t} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, color: "#33525f", fontWeight: 600 }}>
                <svg width="22" height="22" viewBox="-11 -11 22 22" style={{ flexShrink: 0 }}>
                  <circle r="10" fill={c} />
                  <g transform="scale(0.82)"><Glyph tipo={t} /></g>
                </svg>
                {TIPO_LABEL[t]}
              </span>
            ))}
            <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11.5, color: "#946400", fontWeight: 600 }}>
              <svg width="22" height="22" viewBox="-11 -11 22 22"><circle r="9" fill="#e8721f" /><circle r="10.5" fill="none" stroke="#ffc928" strokeWidth="2" /></svg>
              Landmark destacado
            </span>
          </div>

          {/* Leyenda numerada por zona (sincronizada con el mapa) */}
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))" }}>
            {model.zonas.map((z) => (
              <div key={z.nombre} style={{ background: "white", borderRadius: 10, borderTop: `3px solid ${z.stroke}`, padding: "10px 12px" }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#064E3B", marginBottom: 6 }}>
                  {z.nombre} <span style={{ color: "#7a929e", fontWeight: 600 }}>· {z.count}</span>
                </div>
                {model.markers.filter((m) => (m.place.zona ?? "Sin zona") === z.nombre).map((m) => (
                  <div key={m.place.id}
                    onMouseEnter={() => setHovered(m.place.id)} onMouseLeave={() => setHovered(null)}
                    onClick={() => setSelected(m.place.id)}
                    style={{ display: "flex", alignItems: "center", gap: 8, padding: "3px 4px", fontSize: 12, color: "#33525f", cursor: "pointer", background: active === m.place.id ? "#f0f7e8" : "transparent", borderRadius: 5 }}>
                    <span style={{ position: "relative", width: 20, height: 20, flexShrink: 0 }}>
                      <svg width="20" height="20" viewBox="-10 -10 20 20"><circle r="9.5" fill={m.color} />{m.landmark && <circle r="9.5" fill="none" stroke="#ffc928" strokeWidth="1.6" />}<g transform="scale(0.72)"><Glyph tipo={m.place.tipo} /></g></svg>
                    </span>
                    <b style={{ color: m.color, flexShrink: 0 }}>{m.n}</b>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.place.nombre}</span>
                    {(m.place.costoAccesoBRL ?? 0) === 0 && <span style={{ fontSize: 9, color: "#2e9e5b", fontWeight: 700, flexShrink: 0, marginLeft: "auto" }}>GRATIS</span>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
