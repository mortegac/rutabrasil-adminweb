import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import type { Destination } from "../../../types/schema";
import { TIPO_PLACE_BADGE, TIPO_ACTIVITY_BADGE, brl } from "./catalogShared";

// Dashboard de monitoreo del catálogo: agrega en el cliente sobre
// listas livianas (solo ids/tipos). El detalle por zona usa los GSI
// (placesByDestino / activitiesByPlace / pricesByActivity).

const Q_ALL = `
  query CatalogStats {
    listDestinations(limit: 300) { items { id nombre macroregion } }
    listPlaces(limit: 1000) { items { id destinoId tipo } }
    listActivities(limit: 1000) { items { id placeId tipo } }
    listPriceEntries(limit: 2000) { items { id activityId temporada precioBRL fechaFin } }
  }
`;

interface Lite { id: string; [k: string]: unknown }

const PLACE_TIPOS = ["PLAYA", "SECTOR", "MUSEO", "ATRACCION", "PARQUE"];
const ACT_TIPOS = ["ENTRADA", "TOUR", "AVENTURA", "GASTRONOMIA", "EVENTO"];

export default function StatsTab() {
  const [loading, setLoading] = useState(true);
  const [dests, setDests] = useState<Destination[]>([]);
  const [places, setPlaces] = useState<Lite[]>([]);
  const [acts, setActs] = useState<Lite[]>([]);
  const [prices, setPrices] = useState<Lite[]>([]);

  useEffect(() => {
    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const res = await (client as any).graphql({ query: Q_ALL });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const d = (res as any).data;
        setDests(d?.listDestinations?.items ?? []);
        setPlaces(d?.listPlaces?.items ?? []);
        setActs(d?.listActivities?.items ?? []);
        setPrices(d?.listPriceEntries?.items ?? []);
      } catch {
        toast.error("Error cargando estadísticas");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>Cargando estadísticas...</div>;

  // ── Agregaciones ──
  const placesByDest = new Map<string, Lite[]>();
  places.forEach((p) => {
    const k = String(p.destinoId);
    placesByDest.set(k, [...(placesByDest.get(k) ?? []), p]);
  });
  const actsByPlace = new Map<string, Lite[]>();
  acts.forEach((a) => {
    const k = String(a.placeId);
    actsByPlace.set(k, [...(actsByPlace.get(k) ?? []), a]);
  });
  const pricesByAct = new Map<string, Lite[]>();
  prices.forEach((p) => {
    const k = String(p.activityId);
    pricesByAct.set(k, [...(pricesByAct.get(k) ?? []), p]);
  });

  const destsConLugares = dests.filter((d) => (placesByDest.get(d.id) ?? []).length > 0);
  const actsPorTipo = ACT_TIPOS.map((t) => [t, acts.filter((a) => a.tipo === t).length] as const);
  const hoy = new Date().toISOString().slice(0, 10);
  const preciosBaja = prices.filter((p) => p.temporada === "BAJA").length;
  const preciosAlta = prices.filter((p) => p.temporada === "ALTA").length;
  const preciosVencidos = prices.filter((p) => p.fechaFin && String(p.fechaFin) < hoy).length;
  const valores = prices.map((p) => Number(p.precioBRL)).filter((v) => v > 0);
  const precioPromedio = valores.length ? valores.reduce((s, v) => s + v, 0) / valores.length : 0;

  // Calidad de datos
  const lugaresSinActividades = places.filter((p) => !(actsByPlace.get(p.id) ?? []).length);
  const actividadesSinPrecios = acts.filter((a) => !(pricesByAct.get(a.id) ?? []).length);

  const cardStyle: React.CSSProperties = { background: "white", borderRadius: 12, border: "1px solid #F2E5C8", padding: "16px 20px", flex: "1 1 150px", minWidth: 150 };
  const bigNum: React.CSSProperties = { fontSize: 30, fontWeight: 800, color: "#064E3B", lineHeight: 1.1 };
  const cardLabel: React.CSSProperties = { fontSize: 11, fontWeight: 700, color: "#5a7566", textTransform: "uppercase", letterSpacing: ".06em" };
  const th: React.CSSProperties = { padding: "10px 12px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: ".05em" };
  const td: React.CSSProperties = { padding: "9px 12px", fontSize: 13, color: "#18372e" };

  return (
    <div>
      {/* Cards */}
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 20 }}>
        <div style={cardStyle}><div style={cardLabel}>Zonas (destinos)</div><div style={bigNum}>{dests.length}</div><div style={{ fontSize: 12, color: "#5a7566" }}>{destsConLugares.length} con lugares cargados</div></div>
        <div style={cardStyle}><div style={cardLabel}>Lugares</div><div style={bigNum}>{places.length}</div><div style={{ fontSize: 12, color: "#5a7566" }}>{PLACE_TIPOS.filter(t => places.some(p => p.tipo === t)).length} tipos en uso</div></div>
        <div style={cardStyle}><div style={cardLabel}>Actividades</div><div style={bigNum}>{acts.length}</div><div style={{ fontSize: 12, color: "#5a7566" }}>en {actsByPlace.size} lugares</div></div>
        <div style={cardStyle}><div style={cardLabel}>Registros de precio</div><div style={bigNum}>{prices.length}</div><div style={{ fontSize: 12, color: "#5a7566" }}>{preciosBaja} baja · {preciosAlta} alta</div></div>
        <div style={cardStyle}><div style={cardLabel}>Precio promedio</div><div style={bigNum}>{brl(Math.round(precioPromedio))}</div><div style={{ fontSize: 12, color: "#5a7566" }}>sobre {valores.length} precios &gt; 0</div></div>
      </div>

      {/* Alertas de calidad */}
      {(lugaresSinActividades.length > 0 || actividadesSinPrecios.length > 0 || preciosVencidos > 0) && (
        <div style={{ background: "#fef3c7", border: "1px solid #fcd34d", borderRadius: 12, padding: "12px 16px", marginBottom: 20, fontSize: 13, color: "#92400e" }}>
          <b>Datos por completar:</b>
          {lugaresSinActividades.length > 0 && <div>• {lugaresSinActividades.length} lugares sin actividades</div>}
          {actividadesSinPrecios.length > 0 && <div>• {actividadesSinPrecios.length} actividades sin registros de precio</div>}
          {preciosVencidos > 0 && <div>• {preciosVencidos} precios con vigencia vencida (fechaFin &lt; hoy)</div>}
        </div>
      )}

      {/* Actividades por tipo */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20 }}>
        {actsPorTipo.map(([t, n]) => {
          const badge = TIPO_ACTIVITY_BADGE[t];
          return (
            <span key={t} style={{ padding: "6px 14px", borderRadius: 20, fontSize: 13, fontWeight: 700, background: badge.bg, color: badge.color }}>
              {t}: {n}
            </span>
          );
        })}
      </div>

      {/* Tabla zonas × tipos */}
      <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#F2E5C8" }}>
              <th style={th}>Zona</th>
              {PLACE_TIPOS.map((t) => <th key={t} style={{ ...th, textAlign: "center" }}>{t}</th>)}
              <th style={{ ...th, textAlign: "center" }}>Lugares</th>
              <th style={{ ...th, textAlign: "center" }}>Actividades</th>
              <th style={{ ...th, textAlign: "center" }}>Precios</th>
            </tr>
          </thead>
          <tbody>
            {destsConLugares
              .sort((a, b) => (placesByDest.get(b.id)?.length ?? 0) - (placesByDest.get(a.id)?.length ?? 0))
              .map((d, i) => {
                const ps = placesByDest.get(d.id) ?? [];
                const as_ = ps.flatMap((p) => actsByPlace.get(p.id) ?? []);
                const prs = as_.flatMap((a) => pricesByAct.get(a.id) ?? []);
                return (
                  <tr key={d.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                    <td style={{ ...td, fontWeight: 600, color: "#064E3B" }}>{d.nombre}</td>
                    {PLACE_TIPOS.map((t) => {
                      const n = ps.filter((p) => p.tipo === t).length;
                      const badge = TIPO_PLACE_BADGE[t];
                      return (
                        <td key={t} style={{ ...td, textAlign: "center" }}>
                          {n > 0 ? <span style={{ padding: "2px 9px", borderRadius: 12, fontSize: 12, fontWeight: 700, background: badge.bg, color: badge.color }}>{n}</span> : <span style={{ color: "#d1cdc2" }}>—</span>}
                        </td>
                      );
                    })}
                    <td style={{ ...td, textAlign: "center", fontWeight: 700 }}>{ps.length}</td>
                    <td style={{ ...td, textAlign: "center" }}>{as_.length}</td>
                    <td style={{ ...td, textAlign: "center" }}>{prs.length}</td>
                  </tr>
                );
              })}
            {destsConLugares.length === 0 && (
              <tr><td colSpan={9} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>Aún no hay lugares cargados en ninguna zona</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: 12, color: "#5a7566", marginTop: 10 }}>
        {dests.length - destsConLugares.length} zonas sin contenido todavía. Las consultas por zona usan índices GSI (placesByDestino, activitiesByPlace, pricesByActivity).
      </p>
    </div>
  );
}
