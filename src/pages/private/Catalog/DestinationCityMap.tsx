import { useEffect, useMemo, useState } from "react";
import { client } from "../../../lib/amplify-client";

// Mapa SVG de la ciudad/zona seleccionada, generado desde los datos reales:
// proyecta los lugares del destino (lat/lon), dibuja la "tierra" y las zonas
// como manchas suaves con etiqueta, y numera los atractivos por tipo con
// leyenda — estilo mapa turístico. Funciona para los 38 destinos.

const LIST_PLACES = `
  query PlacesByDestino($destinoId: ID!) {
    placesByDestino(destinoId: $destinoId, limit: 200) {
      items { id nombre tipo zona lat lon costoAccesoBRL }
    }
  }
`;

interface CityPlace {
  id: string; nombre: string; tipo: string; zona?: string | null;
  lat?: number | null; lon?: number | null; costoAccesoBRL?: number | null;
}
interface Props {
  destinoId: string;
  destinoNombre: string;
  onOpenCatalog?: () => void;
}

const TIPO_COLOR: Record<string, string> = {
  PLAYA: "#009D91", SECTOR: "#b9872f", MUSEO: "#7c5cd6", ATRACCION: "#e8833a", PARQUE: "#2e9e5b",
};
const ZONA_FILLS = ["#009d9118", "#ffc92822", "#7c5cd615", "#e8833a18", "#2e9e5b18", "#4a6fa518", "#c2578118"];
const ZONA_STROKES = ["#009d91", "#c9a21f", "#7c5cd6", "#e8833a", "#2e9e5b", "#4a6fa5", "#c25781"];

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

// Nube alrededor de cada punto para que el casco tenga cuerpo aun con 1-2 lugares
function cloud(points: Pt[], r: number): Pt[] {
  const out: Pt[] = [];
  for (const p of points)
    for (let a = 0; a < 8; a++)
      out.push({ x: p.x + r * Math.cos((a * Math.PI) / 4), y: p.y + r * Math.sin((a * Math.PI) / 4) });
  return out;
}

// Path suave cerrado: curvas por los puntos medios del casco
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

const W = 640, H = 500, PAD = 70;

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

// Glifos decorativos estilo mapa turístico (trazo minimalista)
const Palm = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} opacity="0.9">
    <path d="M0 0 C1 -6 1 -12 0 -16" stroke="#7a5c38" strokeWidth="2" fill="none" strokeLinecap="round" />
    <path d="M0 -16 C-6 -20 -12 -20 -16 -17 M0 -16 C6 -20 12 -20 16 -17 M0 -16 C-3 -23 -8 -26 -13 -26 M0 -16 C3 -23 8 -26 13 -26"
      stroke="#2e9e5b" strokeWidth="2" fill="none" strokeLinecap="round" />
  </g>
);
const Boat = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} opacity="0.85">
    <path d="M-10 6 L10 6 L6 10 L-6 10 Z" fill="#064E3B" />
    <path d="M0 6 V-14 M0 -14 C6 -9 8 -3 0 4 M0 -12 C-5 -8 -6 -3 0 3" stroke="#064E3B" strokeWidth="1.6" fill="none" />
    <path d="M0 -14 C6 -9 8 -3 0 4" fill="#FFC928" opacity="0.9" />
    <path d="M0 -12 C-5 -8 -6 -3 0 3" fill="white" />
  </g>
);
const Hill = ({ x, y, w }: { x: number; y: number; w: number }) => (
  <path d={`M${x - w} ${y} Q${x - w * 0.4} ${y - w * 0.95} ${x} ${y - w * 0.6} Q${x + w * 0.35} ${y - w * 1.1} ${x + w} ${y} Z`}
    fill="#4f9f6b" opacity="0.5" />
);

export default function DestinationCityMap({ destinoId, destinoNombre, onOpenCatalog }: Props) {
  const [places, setPlaces] = useState<CityPlace[]>([]);
  const [loading, setLoading] = useState(true);
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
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

    // Proyección local equirectangular con corrección de aspecto
    const lats = located.map((p) => p.lat!), lons = located.map((p) => p.lon!);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLon = Math.min(...lons), maxLon = Math.max(...lons);
    const kx = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180));
    const spanX = Math.max((maxLon - minLon) * kx, 0.005);
    const spanY = Math.max(maxLat - minLat, 0.005);
    const scale = Math.min((W - 2 * PAD) / spanX, (H - 2 * PAD) / spanY);
    const ox = (W - spanX * scale) / 2, oy = (H - spanY * scale) / 2;
    const proj = (lat: number, lon: number): Pt => ({
      x: ox + ((lon - minLon) * kx) * scale,
      y: oy + (maxLat - lat) * scale,
    });

    // Orden estable: por zona y nombre → numeración 1..N
    const sorted = [...located].sort((a, b) =>
      (a.zona ?? "").localeCompare(b.zona ?? "", "es") || a.nombre.localeCompare(b.nombre, "es"));
    const pts = sorted.map((p) => proj(p.lat!, p.lon!));

    // Anti-solape de marcadores (relajación de pares) + línea guía si se movió
    const R = 11, MIN = R * 2 + 2;
    const pos = pts.map((p) => ({ ...p }));
    for (let it = 0; it < 60; it++) {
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
      p.x = Math.min(W - 14, Math.max(14, p.x));
      p.y = Math.min(H - 14, Math.max(14, p.y));
    }

    // Tierra: casco de todos los puntos con halo ancho
    const land = blobPath(hull(cloud(pts, 58)));

    // Zonas: manchas + etiqueta en el centroide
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
        path: blobPath(hull(cloud(zpts.map(({ pt }) => pt), 34))),
        cx: c.x, cy: c.y, lx: c.x, ly: topY - 22,
        fill: ZONA_FILLS[zi % ZONA_FILLS.length], stroke: ZONA_STROKES[zi % ZONA_STROKES.length],
      };
    });

    // Anti-solape de etiquetas de zona (empuje vertical entre rótulos cercanos)
    const labels = zonas.map((z) => ({ x: z.lx, y: z.ly, w: z.nombre.length * 7.5 }));
    for (let it = 0; it < 40; it++) {
      let moved = false;
      for (let i = 0; i < labels.length; i++)
        for (let j = i + 1; j < labels.length; j++) {
          const dx = Math.abs(labels[j].x - labels[i].x);
          const dy = labels[j].y - labels[i].y;
          if (dx < (labels[i].w + labels[j].w) / 2 && Math.abs(dy) < 18) {
            const push = (18 - Math.abs(dy)) / 2 + 1;
            if (dy >= 0) { labels[i].y -= push; labels[j].y += push; }
            else { labels[i].y += push; labels[j].y -= push; }
            moved = true;
          }
        }
      if (!moved) break;
    }
    zonas.forEach((z, i) => {
      z.lx = Math.min(W - z.nombre.length * 4, Math.max(z.nombre.length * 4, labels[i].x));
      z.ly = Math.min(H - 10, Math.max(22, labels[i].y));
    });

    // Manchas verdes de parques y cerros decorativos deterministas
    const parquePts = sorted.map((p, i) => ({ p, pt: pts[i] })).filter(({ p }) => p.tipo === "PARQUE").map(({ pt }) => pt);
    const bosque = parquePts.length ? blobPath(hull(cloud(parquePts, 30))) : "";
    const rnd = seeded(destinoId);
    const cx0 = pts.reduce((s2, p) => s2 + p.x, 0) / pts.length;
    const cy0 = pts.reduce((s2, p) => s2 + p.y, 0) / pts.length;
    const hills = Array.from({ length: 4 }, () => ({
      x: cx0 + (rnd() - 0.5) * (W * 0.45),
      y: cy0 + (rnd() - 0.5) * (H * 0.4),
      w: 16 + rnd() * 22,
    }));
    const playas = sorted.map((p, i) => ({ p, pt: pts[i] })).filter(({ p }) => p.tipo === "PLAYA");
    const palms = playas.slice(0, 3).map(({ pt }, i2) => ({ x: pt.x + (i2 % 2 ? 26 : -26), y: pt.y - 8 }));

    const markers = sorted.map((p, i) => ({
      place: p, n: i + 1, x: pos[i].x, y: pos[i].y, ox: pts[i].x, oy: pts[i].y,
      displaced: Math.hypot(pos[i].x - pts[i].x, pos[i].y - pts[i].y) > 5,
      color: TIPO_COLOR[p.tipo] ?? "#009D91",
    }));

    return { land, zonas, markers, sorted, bosque, hills, palms, sinCoords: places.length - located.length };
  }, [places, destinoId]);

  return (
    <div style={{ background: "#dceef5", border: "1px solid #c7dde8", borderRadius: 14, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div>
          <div style={{ fontWeight: 700, color: "#064E3B", fontSize: 17 }}>{destinoNombre}</div>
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
        <div style={{ textAlign: "center", padding: 60, color: "#4a6b7a" }}>Generando mapa…</div>
      ) : !model ? (
        <div style={{ textAlign: "center", padding: 60, color: "#4a6b7a" }}>Este destino no tiene lugares con coordenadas.</div>
      ) : (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block", borderRadius: 10 }}
            role="img" aria-label={`Mapa de atractivos de ${destinoNombre}`}>
            {/* Mar */}
            <defs>
              <linearGradient id="mar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#bfe0ef" />
                <stop offset="1" stopColor="#8ec4de" />
              </linearGradient>
            </defs>
            <rect width={W} height={H} fill="url(#mar)" rx="10" />
            {[0.2, 0.45, 0.72].map((f) => (
              <path key={f} d={`M0 ${H * f} q 30 -8 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0`}
                stroke="#ffffff55" strokeWidth="1.5" fill="none" />
            ))}
            {/* Tierra con borde de playa */}
            <path d={model.land} fill="none" stroke="#fdf3cf" strokeWidth="14" strokeLinejoin="round" opacity="0.95" />
            <path d={model.land} fill="#f1ead3" stroke="#d9cfae" strokeWidth="1.5" />
            {/* Verde: cerros decorativos y parques reales */}
            {model.hills.map((h2, i2) => <Hill key={i2} x={h2.x} y={h2.y} w={h2.w} />)}
            {model.bosque && <path d={model.bosque} fill="#3f8f5f" opacity="0.28" />}
            {/* Zonas */}
            {model.zonas.map((z) => (
              <path key={z.nombre} d={z.path} fill={z.fill} stroke={z.stroke} strokeWidth="1.5" strokeDasharray="5 4" />
            ))}
            {/* Marcadores numerados */}
            {model.markers.map((m) => (
              <g key={m.place.id}
                onMouseEnter={() => setHovered(m.place.id)} onMouseLeave={() => setHovered(null)}
                style={{ cursor: "default" }}>
                {m.displaced && <line x1={m.ox} y1={m.oy} x2={m.x} y2={m.y} stroke={m.color} strokeWidth="1" opacity="0.5" />}
                <circle cx={m.x} cy={m.y} r={hovered === m.place.id ? 13 : 11} fill={m.color}
                  stroke="white" strokeWidth="2" />
                <text x={m.x} y={m.y + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="white">{m.n}</text>
                <title>{`${m.n} · ${m.place.nombre} (${m.place.tipo})`}</title>
              </g>
            ))}
            {/* Etiquetas de zona (capa superior, con halo) */}
            {model.zonas.map((z) => (
              <text key={`l-${z.nombre}`} x={z.lx} y={z.ly} textAnchor="middle" fontSize="12" fontWeight="800"
                fill={z.stroke} stroke="#ffffff" strokeWidth="4" paintOrder="stroke" letterSpacing="1">
                {z.nombre.toUpperCase()}
              </text>
            ))}
            {/* Decoraciones */}
            {model.palms.map((pa, i2) => <Palm key={i2} x={pa.x} y={pa.y} />)}
            <Boat x={W - 56} y={H - 64} />
            {/* Cartel del mapa */}
            <g>
              <rect x="14" y="14" width={Math.min(300, 26 + destinoNombre.length * 11)} height="34" rx="6" fill="white" stroke="#064E3B" strokeWidth="1.5" />
              <text x="28" y="36" fontSize="15" fontWeight="800" fill="#064E3B">{destinoNombre}</text>
            </g>
            {/* Rótulo del océano */}
            <text x="22" y={H - 18} fontSize="16" fontStyle="italic" fontWeight="700" fill="#ffffffcc" letterSpacing="1">
              Océano Atlántico
            </text>
          </svg>

          {/* Leyenda de tipos */}
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", margin: "12px 2px 10px" }}>
            {Object.entries(TIPO_COLOR).map(([t, c]) => (
              <span key={t} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "#33525f", fontWeight: 600 }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: c, display: "inline-block" }} />
                {t.charAt(0) + t.slice(1).toLowerCase()}
              </span>
            ))}
          </div>

          {/* Leyenda numerada por zona */}
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
            {model.zonas.map((z) => (
              <div key={z.nombre} style={{ background: "white", borderRadius: 10, borderTop: `3px solid ${z.stroke}`, padding: "10px 12px" }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#064E3B", marginBottom: 6 }}>
                  {z.nombre} <span style={{ color: "#7a929e", fontWeight: 600 }}>· {z.count}</span>
                </div>
                {model.markers.filter((m) => (m.place.zona ?? "Sin zona") === z.nombre).map((m) => (
                  <div key={m.place.id}
                    onMouseEnter={() => setHovered(m.place.id)} onMouseLeave={() => setHovered(null)}
                    style={{ display: "flex", alignItems: "center", gap: 7, padding: "2px 0", fontSize: 12, color: "#33525f", background: hovered === m.place.id ? "#f0f7e8" : "transparent", borderRadius: 4 }}>
                    <span style={{ width: 18, height: 18, borderRadius: "50%", background: m.color, color: "white", fontSize: 10, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{m.n}</span>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.place.nombre}</span>
                    {(m.place.costoAccesoBRL ?? 0) === 0 && <span style={{ fontSize: 9, color: "#2e9e5b", fontWeight: 700, flexShrink: 0 }}>GRATIS</span>}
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
