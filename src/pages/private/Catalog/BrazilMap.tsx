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

const REGION_ORDER = ["NORTE", "NORDESTE", "CENTRO_OESTE", "SUDESTE", "SUL"];

const poly = (pts: Pt[]) => pts.map(([lo, la]) => `${X(lo).toFixed(1)},${Y(la).toFixed(1)}`).join(" ");

interface BrazilMapProps {
  destinations: Destination[];
  selectedId?: string;
  onSelect?: (id: string) => void;
}

export default function BrazilMap({ destinations, selectedId, onSelect }: BrazilMapProps) {
  const withCoords = destinations
    .filter((d) => d.lat != null && d.lon != null)
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
  const missing = destinations.filter((d) => d.lat == null || d.lon == null);

  return (
    <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "flex-start" }}>
      {/* Mapa */}
      <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", padding: 16, flex: "0 1 580px" }}>
        <svg viewBox="0 0 560 580" style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label="Mapa de Brasil con las zonas del catálogo">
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
          {withCoords.map((d, i) => {
            const sel = d.id === selectedId;
            return (
              <g
                key={d.id}
                onClick={() => onSelect?.(d.id)}
                style={{ cursor: onSelect ? "pointer" : "default" }}
              >
                <title>{d.nombre}</title>
                <circle cx={X(d.lon as number)} cy={Y(d.lat as number)} r={sel ? 9 : 6.5} fill={sel ? "#FFC928" : "#064E3B"} stroke="white" strokeWidth={1.5} />
                <text x={X(d.lon as number)} y={Y(d.lat as number) + 3} textAnchor="middle" fontSize={7.5} fontWeight={700} fill={sel ? "#064E3B" : "white"} style={{ pointerEvents: "none" }}>
                  {i + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Leyenda numerada por región */}
      <div style={{ flex: "1 1 300px", minWidth: 280 }}>
        {REGION_ORDER.map((k) => {
          const r = REGIONS[k];
          const dests = withCoords.filter((d) => d.macroregion === k);
          if (!dests.length) return null;
          return (
            <div key={k} style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <span style={{ width: 14, height: 14, borderRadius: 4, background: r.color, border: "1px solid rgba(6,78,59,.35)" }} />
                <span style={{ fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: ".05em" }}>
                  {r.label} · {dests.length}
                </span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2px 14px" }}>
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
        {missing.length > 0 && (
          <p style={{ fontSize: 12, color: "#b45309", background: "#fef3c7", padding: "8px 10px", borderRadius: 8 }}>
            Sin coordenadas (no aparecen en el mapa): {missing.map((d) => d.nombre).join(", ")}
          </p>
        )}
      </div>
    </div>
  );
}
