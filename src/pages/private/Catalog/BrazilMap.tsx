import { useEffect, useMemo, useState } from "react";
import { client } from "../../../lib/amplify-client";
import type { Destination } from "../../../types/schema";

// Mapa simplificado de Brasil: 5 macroregiones proyectadas con
// equirectangular lineal (lon -74..-34 → x 0..520, lat 5.3..-33.8 → y 0..560).
// Los marcadores se ubican por lat/lon reales del modelo Destination.

const X = (lon: number) => (lon + 74) * 13;
const Y = (lat: number) => (5.3 - lat) * 14.3;

type Pt = [number, number]; // [lon, lat]

const REGIONS: Record<string, { color: string; label: string; labelAt: Pt; pts: Pt[] }> = {
  NORTE: {
    color: "#d9f0e3", label: "Norte", labelAt: [-61, -4.5],
    pts: [[-73.9, -7.5], [-66, -11], [-61.8, -13.6], [-59.8, -12.4], [-56, -9.9], [-50.6, -9.6], [-50, -12.5], [-48.3, -13.3], [-46.1, -12.8], [-45.9, -5.6], [-46.3, -1.2], [-48, -0.7], [-50, 0.1], [-51.2, 4.4], [-54, 2.5], [-58, 1.6], [-60.2, 5.2], [-63.9, 4.1], [-67.1, 2.1], [-70, 0.6], [-70, -4.3], [-73.8, -4.4]],
  },
  NORDESTE: {
    color: "#ffe9c7", label: "Nordeste", labelAt: [-41.5, -7.5],
    pts: [[-46.3, -1.2], [-45.9, -5.6], [-46.1, -12.8], [-46.4, -15.3], [-43.7, -14.9], [-40.5, -15.9], [-39.1, -18.1], [-37.7, -12.1], [-35.2, -9], [-34.8, -7.2], [-35.5, -5.2], [-38.5, -3.6], [-41.8, -2.9], [-44.3, -2.4]],
  },
  CENTRO_OESTE: {
    color: "#f6efd3", label: "Centro-Oeste", labelAt: [-54.5, -16],
    pts: [[-61.8, -13.6], [-60.2, -16.3], [-57.8, -18], [-58, -20.2], [-55.8, -22.3], [-54.2, -23.9], [-53, -23.8], [-51.5, -22.5], [-50.9, -19.9], [-47.4, -18.3], [-46.4, -15.3], [-46.1, -12.8], [-48.3, -13.3], [-50, -12.5], [-50.6, -9.6], [-56, -9.9], [-59.8, -12.4]],
  },
  SUDESTE: {
    color: "#dbeafe", label: "Sudeste", labelAt: [-44.5, -19.5],
    pts: [[-46.4, -15.3], [-43.7, -14.9], [-40.5, -15.9], [-39.1, -18.1], [-40.1, -20.3], [-41.2, -21.6], [-42, -23], [-44.7, -23.4], [-46.4, -24], [-48.1, -25.3], [-49.6, -23.2], [-52.6, -22.6], [-53, -23.8], [-51.5, -22.5], [-50.9, -19.9], [-47.4, -18.3]],
  },
  SUL: {
    color: "#ecdff5", label: "Sul", labelAt: [-52.5, -28.5],
    pts: [[-48.1, -25.3], [-49.6, -23.2], [-52.6, -22.6], [-53, -23.8], [-54.2, -23.9], [-54.6, -25.6], [-57.6, -30.2], [-56.8, -30.8], [-53.1, -32.7], [-53.4, -33.7], [-52.1, -32.1], [-50.7, -30.3], [-48.8, -28.6], [-48.5, -27.6], [-48.6, -26.2]],
  },
};

// Silueta del continente (recortada al lienzo): lo que no cubre Brasil
// queda en gris = países colindantes. El mar es el fondo celeste.
const CONTINENT: Pt[] = [
  [-74, 5.3], [-58.5, 5.3], [-57.3, 5.0], [-55.9, 5.3], [-52.6, 5.3], [-51.8, 4.6],
  [-51.2, 4.4], [-50, 0.1], [-48, -0.7], [-44.3, -2.4], [-41.8, -2.9], [-38.5, -3.6],
  [-35.5, -5.2], [-34.8, -7.2], [-35.2, -9], [-37.7, -12.1], [-39.1, -18.1],
  [-40.1, -20.3], [-41.2, -21.6], [-42, -23], [-44.7, -23.4], [-46.4, -24],
  [-48.1, -25.3], [-48.6, -26.2], [-48.5, -27.6], [-48.8, -28.6], [-50.7, -30.3],
  [-52.1, -32.1], [-53.4, -33.7], [-53.8, -33.8], [-71.8, -33.8], [-71.6, -33],
  [-71.5, -29.9], [-70.4, -23], [-70.3, -18.4], [-72, -17], [-74, -15.4],
];

// Países colindantes (etiquetas sobre la zona gris)
const NEIGHBORS: { name: string; at: Pt }[] = [
  { name: "VENEZUELA", at: [-66.5, 3.4] },
  { name: "COLOMBIA", at: [-72.2, 0.8] },
  { name: "PERÚ", at: [-72.4, -9] },
  { name: "BOLIVIA", at: [-64.8, -17.5] },
  { name: "PARAGUAY", at: [-58.7, -22.3] },
  { name: "ARGENTINA", at: [-64.5, -29] },
  { name: "CHILE", at: [-70.7, -29.3] },
  { name: "URUGUAY", at: [-56.3, -32.9] },
];

const REGION_ORDER = ["NORTE", "NORDESTE", "CENTRO_OESTE", "SUDESTE", "SUL"];

const LIST_ZONES = `
  query ListZones { listZones(limit: 20) { items { key nombre descripcion } } }
`;

// Fallback si la tabla Zone aún no tiene registros (la fuente es la BD)
const REGION_RESUMEN: Record<string, string> = {
  NORTE: "Amazonía: Manaos, Alter do Chão, selva y ríos amazónicos.",
  NORDESTE: "Playas y cultura: Salvador, Recife, Fortaleza, Maragogi, Jericoacoara, Porto de Galinhas y los Lençóis Maranhenses.",
  CENTRO_OESTE: "Naturaleza y fauna: Pantanal Norte y Sur, Bonito y la Chapada dos Veadeiros.",
  SUDESTE: "Ciudades e historia: Río de Janeiro, São Paulo, Búzios, Paraty, Ilha Grande y Ouro Preto.",
  SUL: "Sur templado: Florianópolis, Balneário Camboriú, Gramado y las Cataratas de Foz do Iguaçu.",
};

const poly = (pts: Pt[]) => pts.map(([lo, la]) => `${X(lo).toFixed(1)},${Y(la).toFixed(1)}`).join(" ");

interface BrazilMapProps {
  destinations: Destination[];
  selectedId?: string;
  onSelect?: (id: string) => void;
}

const R = 7.5;          // radio del marcador
const MIN_DIST = R * 2 + 2; // separación mínima entre centros

export default function BrazilMap({ destinations, selectedId, onSelect }: BrazilMapProps) {
  const [zoneDescs, setZoneDescs] = useState<Record<string, string>>({});
  useEffect(() => {
    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const res = await (client as any).graphql({ query: LIST_ZONES });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const items: { key: string; descripcion: string }[] = (res as any).data?.listZones?.items ?? [];
        const map: Record<string, string> = {};
        items.forEach((z) => { map[z.key] = z.descripcion; });
        setZoneDescs(map);
      } catch { /* fallback estático */ }
    })();
  }, []);

  const withCoords = destinations
    .filter((d) => d.lat != null && d.lon != null)
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
  const missing = destinations.filter((d) => d.lat == null || d.lon == null);

  // Posiciones sin solapamiento: relajación iterativa que separa pares
  // más cercanos que MIN_DIST; cada marcador conserva una línea guía a
  // su ubicación geográfica real.
  const positions = useMemo(() => {
    const pos = withCoords.map((d) => ({
      x: X(d.lon as number), y: Y(d.lat as number),
      ox: X(d.lon as number), oy: Y(d.lat as number),
    }));
    for (let iter = 0; iter < 60; iter++) {
      let moved = false;
      for (let i = 0; i < pos.length; i++) {
        for (let j = i + 1; j < pos.length; j++) {
          const dx = pos[j].x - pos[i].x;
          const dy = pos[j].y - pos[i].y;
          const dist = Math.hypot(dx, dy) || 0.01;
          if (dist < MIN_DIST) {
            const push = (MIN_DIST - dist) / 2;
            const ux = dx / dist, uy = dy / dist;
            pos[i].x -= ux * push; pos[i].y -= uy * push;
            pos[j].x += ux * push; pos[j].y += uy * push;
            moved = true;
          }
        }
      }
      if (!moved) break;
    }
    // mantener dentro del lienzo
    for (const p of pos) {
      p.x = Math.min(552, Math.max(8, p.x));
      p.y = Math.min(572, Math.max(8, p.y));
    }
    return pos;
  }, [withCoords.map((d) => d.id).join()]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Mapa */}
      <div style={{ background: "#e8f3f8", borderRadius: 12, border: "1px solid #F2E5C8", padding: 16, width: "100%", boxSizing: "border-box" }}>
        <svg viewBox="0 0 560 580" style={{ width: "100%", maxWidth: 480, height: "auto", display: "block", margin: "0 auto" }} role="img" aria-label="Mapa de Brasil con las zonas del catálogo">
          {/* Mar de fondo */}
          <rect x="0" y="0" width="560" height="580" fill="#e8f3f8" rx="8" />
          {/* Países colindantes en gris (silueta del continente bajo Brasil) */}
          <polygon points={poly(CONTINENT)} fill="#e3e0d8" stroke="#c9c5b9" strokeWidth={1} strokeLinejoin="round" />
          {NEIGHBORS.map((n) => (
            <text key={n.name} x={X(n.at[0])} y={Y(n.at[1])} textAnchor="middle" fontSize={9} fontWeight={600} fill="#8a8577" letterSpacing=".04em">{n.name}</text>
          ))}
          {/* Océanos */}
          <text x={550} y={Y(-29.5)} textAnchor="end" fontSize={11} fontStyle="italic" fontWeight={600} fill="#7fa8bc" letterSpacing=".08em">OCÉANO ATLÁNTICO</text>
          <text x={10} y={Y(-26.5)} textAnchor="start" fontSize={11} fontStyle="italic" fontWeight={600} fill="#7fa8bc" letterSpacing=".08em">OCÉANO{"\u00A0"}PACÍFICO</text>
          {REGION_ORDER.map((k) => {
            const r = REGIONS[k];
            return (
              <g key={k}>
                <polygon points={poly(r.pts)} fill={r.color} stroke="#064E3B" strokeWidth={1.2} strokeOpacity={0.35} strokeLinejoin="round" />
                <text x={X(r.labelAt[0])} y={Y(r.labelAt[1])} textAnchor="middle" fontSize={13} fontWeight={700} fill="#064E3B" opacity={0.5}>
                  {r.label.toUpperCase()}
                </text>
              </g>
            );
          })}
          {/* líneas guía hacia la ubicación real cuando el marcador fue desplazado */}
          {withCoords.map((d, i) => {
            const p = positions[i];
            if (!p || Math.hypot(p.x - p.ox, p.y - p.oy) < 4) return null;
            return <line key={`l-${d.id}`} x1={p.ox} y1={p.oy} x2={p.x} y2={p.y} stroke="#064E3B" strokeWidth={0.8} strokeOpacity={0.4} />;
          })}
          {withCoords.map((d, i) => {
            const sel = d.id === selectedId;
            const p = positions[i];
            if (!p) return null;
            return (
              <g
                key={d.id}
                onClick={() => onSelect?.(d.id)}
                style={{ cursor: onSelect ? "pointer" : "default" }}
              >
                <title>{d.nombre}</title>
                <circle cx={p.x} cy={p.y} r={sel ? 9 : R} fill={sel ? "#FFC928" : "#064E3B"} stroke="white" strokeWidth={1.5} />
                <text x={p.x} y={p.y + 3} textAnchor="middle" fontSize={8} fontWeight={700} fill={sel ? "#064E3B" : "white"} style={{ pointerEvents: "none" }}>
                  {i + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Leyenda: una card por zona con resumen y detalle de números */}
      <div>
        <div style={{ fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 12 }}>
          Referencia de números
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 14 }}>
        {REGION_ORDER.map((k) => {
          const r = REGIONS[k];
          const dests = withCoords.filter((d) => d.macroregion === k);
          if (!dests.length) return null;
          return (
            <div key={k} style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", borderTop: `4px solid ${r.color}`, padding: "14px 16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <span style={{ width: 14, height: 14, borderRadius: 4, background: r.color, border: "1px solid rgba(6,78,59,.35)" }} />
                <span style={{ fontSize: 13, fontWeight: 800, color: "#064E3B", textTransform: "uppercase", letterSpacing: ".05em" }}>
                  Zona {r.label} · {dests.length}
                </span>
              </div>
              <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "#5a7566", lineHeight: 1.5 }}>
                {zoneDescs[k] ?? REGION_RESUMEN[k]}
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "2px 10px" }}>
                {dests.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => onSelect?.(d.id)}
                    style={{
                      display: "flex", alignItems: "center", gap: 7, padding: "3px 6px",
                      background: d.id === selectedId ? "#FFF3CF" : "transparent",
                      border: "none", borderRadius: 6, cursor: "pointer", textAlign: "left",
                    }}
                  >
                    <span style={{ width: 17, height: 17, borderRadius: "50%", background: "#064E3B", color: "white", fontSize: 9, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      {withCoords.indexOf(d) + 1}
                    </span>
                    <span style={{ fontSize: 13, color: "#18372e" }}>{d.nombre}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        </div>
        {missing.length > 0 && (
          <p style={{ fontSize: 12, color: "#b45309", background: "#fef3c7", padding: "8px 10px", borderRadius: 8, marginTop: 12 }}>
            Sin coordenadas (no aparecen en el mapa): {missing.map((d) => d.nombre).join(", ")}
          </p>
        )}
      </div>
    </div>
  );
}
