import ActivityDescription from "./ActivityDescription";
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import type { Activity, Destination, Place, PriceEntry } from "../../../types/schema";
import PlaceDetail from "./detail/PlaceDetail";
import ActivityDetail from "./detail/ActivityDetail";
import PriceDetail from "./detail/PriceDetail";
import { TIPO_PLACE_BADGE, TIPO_ACTIVITY_BADGE, TEMPORADA_BADGE, brl, PLACE_EXTRA_FIELDS, ACTIVITY_EXTRA_FIELDS } from "./catalogShared";
import SlideOver from "../../../components/ui/SlideOver";
import FoodSection from "./food/FoodSection";
import FoodVenueList from "./food/FoodVenueList";
import { useFoodVenues } from "./food/useFoodVenues";
import { FOOD_TIPOS } from "./food/foodShared";

// Dashboard de monitoreo del catálogo: agrega en el cliente sobre
// listas livianas. Cada celda de la matriz abre un SlideOver con el detalle.
// El detalle por zona usa las relaciones place→activity→price ya cargadas.

const Q_ALL = `
  query CatalogStats {
    listDestinations(limit: 300) { items { id nombre macroregion } }
    listPlaces(limit: 1000) { items { id destinoId tipo nombre zona lat lon descripcion destacado costoAccesoBRL horario notas ${PLACE_EXTRA_FIELDS} } }
    listActivities(limit: 1000) { items { id placeId tipo nombre descripcion duracion notas ${ACTIVITY_EXTRA_FIELDS} } }
    listPriceEntries(limit: 2000) { items { id activityId temporada precioBRL precioReducidoBRL fechaInicio fechaFin diasGratis descuentos notas } }
  }
`;

type PlaceLite = Place & { tipo: string };
type ActLite = Activity & { tipo: string };
type PriceLite = PriceEntry;

type Drill = { kind: "place"; item: PlaceLite } | { kind: "act"; item: ActLite } | { kind: "price"; item: PriceLite; act: ActLite };

const PLACE_TIPOS = ["PLAYA", "SECTOR", "MUSEO", "ATRACCION", "PARQUE"];
const ACT_TIPOS = ["ENTRADA", "TOUR", "AVENTURA", "GASTRONOMIA", "EVENTO"];

type DetailKind = "placeTipo" | "lugares" | "actividades" | "precios" | "gastronomia";
interface Detail { dest: Destination; kind: DetailKind; tipo?: string }

export default function StatsTab() {
  const [loading, setLoading] = useState(true);
  const [dests, setDests] = useState<Destination[]>([]);
  const [places, setPlaces] = useState<PlaceLite[]>([]);
  const [acts, setActs] = useState<ActLite[]>([]);
  const [prices, setPrices] = useState<PriceLite[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  // Ítem elegido dentro de la lista del SlideOver: muestra su detalle completo
  const [drill, setDrill] = useState<Drill | null>(null);
  // Categoría de actividad elegida en las etiquetas: filtra la tabla de zonas
  const [cat, setCat] = useState("");
  const { venues: foodVenues, loading: foodLoading } = useFoodVenues();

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

  const agg = useMemo(() => {
    const placesByDest = new Map<string, PlaceLite[]>();
    places.forEach((p) => placesByDest.set(p.destinoId, [...(placesByDest.get(p.destinoId) ?? []), p]));
    const actsByPlace = new Map<string, ActLite[]>();
    acts.forEach((a) => actsByPlace.set(a.placeId, [...(actsByPlace.get(a.placeId) ?? []), a]));
    const pricesByAct = new Map<string, PriceLite[]>();
    prices.forEach((p) => pricesByAct.set(p.activityId, [...(pricesByAct.get(p.activityId) ?? []), p]));
    return { placesByDest, actsByPlace, pricesByAct };
  }, [places, acts, prices]);

  if (loading) return <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>Cargando estadísticas...</div>;

  const { placesByDest, actsByPlace, pricesByAct } = agg;
  const destsConLugares = dests.filter((d) => (placesByDest.get(d.id) ?? []).length > 0);
  const venuesOf = (destId: string) => foodVenues.filter((v) => v.destinoId === destId);
  // Con una categoría elegida, la tabla cuenta solo sus actividades y los lugares que las tienen
  const actsOf = (placeId: string) => (actsByPlace.get(placeId) ?? []).filter((a) => !cat || a.tipo === cat);
  const placesOf = (destId: string) => (placesByDest.get(destId) ?? []).filter((p) => !cat || actsOf(p.id).length > 0);
  const rows = dests
    .filter((d) => placesOf(d.id).length > 0 || ((!cat || cat === "GASTRONOMIA") && venuesOf(d.id).length > 0))
    .sort((a, b) => placesOf(b.id).length - placesOf(a.id).length);
  const actsPorTipo = ACT_TIPOS.map((t) => [t, acts.filter((a) => a.tipo === t).length] as const);
  const hoy = new Date().toISOString().slice(0, 10);
  const preciosBaja = prices.filter((p) => p.temporada === "BAJA").length;
  const preciosAlta = prices.filter((p) => p.temporada === "ALTA").length;
  const preciosVencidos = prices.filter((p) => p.fechaFin && String(p.fechaFin) < hoy).length;
  const valores = prices.map((p) => Number(p.precioBRL)).filter((v) => v > 0);
  const precioPromedio = valores.length ? valores.reduce((s, v) => s + v, 0) / valores.length : 0;
  const lugaresSinActividades = places.filter((p) => !(actsByPlace.get(p.id) ?? []).length);
  const actividadesSinPrecios = acts.filter((a) => !(pricesByAct.get(a.id) ?? []).length);

  const cardStyle: React.CSSProperties = { background: "white", borderRadius: 12, border: "1px solid #F2E5C8", padding: "16px 20px", flex: "1 1 150px", minWidth: 150 };
  const bigNum: React.CSSProperties = { fontSize: 30, fontWeight: 800, color: "#064E3B", lineHeight: 1.1 };
  const cardLabel: React.CSSProperties = { fontSize: 11, fontWeight: 700, color: "#5a7566", textTransform: "uppercase", letterSpacing: ".06em" };
  const th: React.CSSProperties = { padding: "10px 12px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: ".05em" };
  const td: React.CSSProperties = { padding: "9px 12px", fontSize: 13, color: "#18372e" };
  const clickable: React.CSSProperties = { cursor: "pointer" };

  const open = (dest: Destination, kind: DetailKind, tipo?: string, has?: boolean) => {
    if (has === false) return;
    setDrill(null);
    setDetail({ dest, kind, tipo });
  };

  // ── Contenido del SlideOver ──
  function renderDetail() {
    if (!detail) return null;
    const { dest, kind, tipo } = detail;
    const ps = placesOf(dest.id);
    const rowStyle: React.CSSProperties = { borderTop: "1px solid #F2E5C8", padding: "10px 0" };

    const placeById = (id: string) => places.find((x) => x.id === id) ?? null;
    const rowBtn: React.CSSProperties = { ...rowStyle, display: "block", width: "100%", textAlign: "left", background: "none", border: "none", borderTop: "1px solid #F2E5C8", cursor: "pointer", fontFamily: "inherit", color: "inherit" };

    if (drill) {
      const act = drill.kind === "price" ? drill.act : drill.kind === "act" ? drill.item : null;
      const parent = drill.kind === "place" ? null : placeById(act?.placeId ?? "");
      return (
        <div>
          <button onClick={() => setDrill(null)} style={{ background: "none", border: "none", padding: 0, marginBottom: 12, cursor: "pointer", color: "#009D91", fontWeight: 700, fontSize: 13, fontFamily: "inherit" }}>← Volver</button>
          {drill.kind === "place" && <PlaceDetail key={drill.item.id} place={drill.item} destinoNombre={dest.nombre} />}
          {drill.kind === "act" && <ActivityDetail key={drill.item.id} activity={drill.item} place={parent} destinoNombre={dest.nombre} />}
          {drill.kind === "price" && <PriceDetail key={drill.item.id} price={drill.item} activity={drill.act} place={parent} destinoNombre={dest.nombre} />}
        </div>
      );
    }

    if (kind === "gastronomia") return <FoodVenueList key={dest.id} venues={venuesOf(dest.id)} />;

    if (kind === "lugares" || kind === "placeTipo") {
      const list = kind === "placeTipo" ? ps.filter((p) => p.tipo === tipo) : ps;
      return (
        <div style={{ fontSize: 14, color: "#18372e" }}>
          <p style={{ margin: "0 0 12px", color: "#5a7566" }}>{list.length} {list.length === 1 ? "lugar" : "lugares"}{tipo ? ` de tipo ${tipo}` : ""} en {dest.nombre}.</p>
          {list.map((p) => {
            const b = TIPO_PLACE_BADGE[p.tipo];
            const nA = actsOf(p.id).length;
            return (
              <button key={p.id} type="button" onClick={() => setDrill({ kind: "place", item: p })} style={rowBtn}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                  <b style={{ color: "#064E3B" }}>{p.nombre}</b>
                  {b && <span style={{ padding: "2px 9px", borderRadius: 12, fontSize: 11, fontWeight: 700, background: b.bg, color: b.color }}>{p.tipo}</span>}
                </div>
                <div style={{ fontSize: 12, color: "#5a7566", marginTop: 3 }}>
                  {p.zona ?? "Sin zona"} · {nA} actividad{nA === 1 ? "" : "es"} · {(p.costoAccesoBRL ?? 0) === 0 ? "acceso gratuito" : `acceso ${brl(p.costoAccesoBRL ?? 0)}`}
                </div>
              </button>
            );
          })}
        </div>
      );
    }

    if (kind === "actividades") {
      const list = ps.flatMap((p) => actsOf(p.id).map((a) => ({ a, p })));
      return (
        <div style={{ fontSize: 14, color: "#18372e" }}>
          <p style={{ margin: "0 0 12px", color: "#5a7566" }}>{list.length} actividades en {dest.nombre}.</p>
          {list.map(({ a, p }) => {
            const b = TIPO_ACTIVITY_BADGE[a.tipo];
            const nP = (pricesByAct.get(a.id) ?? []).length;
            return (
              <button key={a.id} type="button" onClick={() => setDrill({ kind: "act", item: a })} style={rowBtn}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                  <b style={{ color: "#064E3B" }}>{a.nombre}</b>
                  {b && <span style={{ padding: "2px 9px", borderRadius: 12, fontSize: 11, fontWeight: 700, background: b.bg, color: b.color }}>{a.tipo}</span>}
                </div>
                <ActivityDescription text={a.descripcion} />
                <div style={{ fontSize: 12, color: "#5a7566", marginTop: 3 }}>
                  {p.nombre}{a.duracion ? ` · ${a.duracion}` : ""} · {nP} precio{nP === 1 ? "" : "s"}
                </div>
              </button>
            );
          })}
        </div>
      );
    }

    // precios
    const list = ps
      .flatMap((p) => actsOf(p.id))
      .flatMap((a) => (pricesByAct.get(a.id) ?? []).map((pr) => ({ pr, a })));
    return (
      <div style={{ fontSize: 14, color: "#18372e" }}>
        <p style={{ margin: "0 0 12px", color: "#5a7566" }}>{list.length} registros de precio en {dest.nombre}.</p>
        {list.map(({ pr, a }) => {
          const tb = pr.temporada ? TEMPORADA_BADGE[pr.temporada] : null;
          const vencido = !!pr.fechaFin && String(pr.fechaFin) < hoy;
          return (
            <button key={pr.id} type="button" onClick={() => setDrill({ kind: "price", item: pr, act: a })} style={rowBtn}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                <b style={{ color: "#064E3B", fontSize: 13 }}>{a.nombre}</b>
                <span style={{ fontWeight: 800, color: "#064E3B" }}>{pr.precioBRL === 0 ? "GRATIS" : brl(pr.precioBRL)}</span>
              </div>
              <ActivityDescription text={a.descripcion} />
              <div style={{ fontSize: 12, color: "#5a7566", marginTop: 3, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                {tb && <span style={{ padding: "1px 8px", borderRadius: 10, fontSize: 10, fontWeight: 700, background: tb.bg, color: tb.color }}>{pr.temporada}</span>}
                <span>{pr.fechaInicio ?? "—"}{pr.fechaFin ? ` → ${pr.fechaFin}` : ""}</span>
                <span style={{ padding: "1px 8px", borderRadius: 10, fontSize: 10, fontWeight: 700, background: vencido ? "#fee2e2" : "#dcfce7", color: vencido ? "#dc2626" : "#15803d" }}>
                  {vencido ? "Vencido" : "Vigente"}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  const detailTitle = detail
    ? detail.kind === "placeTipo" ? `${detail.dest.nombre} · ${detail.tipo}`
      : detail.kind === "lugares" ? `${detail.dest.nombre} · Lugares`
      : detail.kind === "actividades" ? `${detail.dest.nombre} · Actividades`
      : detail.kind === "gastronomia" ? `${detail.dest.nombre} · Gastronomía`
      : `${detail.dest.nombre} · Precios`
    : "";

  return (
    <div>
      {/* Cards */}
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 20 }}>
        <div style={cardStyle}><div style={cardLabel}>Zonas (destinos)</div><div style={bigNum}>{dests.length}</div><div style={{ fontSize: 12, color: "#5a7566" }}>{destsConLugares.length} con lugares cargados</div></div>
        <div style={cardStyle}><div style={cardLabel}>Lugares</div><div style={bigNum}>{places.length}</div><div style={{ fontSize: 12, color: "#5a7566" }}>{PLACE_TIPOS.filter(t => places.some(p => p.tipo === t)).length} tipos en uso</div></div>
        <div style={cardStyle}><div style={cardLabel}>Actividades</div><div style={bigNum}>{acts.length}</div><div style={{ fontSize: 12, color: "#5a7566" }}>en {actsByPlace.size} lugares</div></div>
        <div style={cardStyle}><div style={cardLabel}>Registros de precio</div><div style={bigNum}>{prices.length}</div><div style={{ fontSize: 12, color: "#5a7566" }}>{preciosBaja} baja · {preciosAlta} alta</div></div>
        <div style={cardStyle}><div style={cardLabel}>Precio promedio</div><div style={bigNum}>{brl(Math.round(precioPromedio))}</div><div style={{ fontSize: 12, color: "#5a7566" }}>sobre {valores.length} precios &gt; 0</div></div>
        <div style={cardStyle}><div style={cardLabel}>Restaurantes y bares</div><div style={bigNum}>{foodVenues.length}</div><div style={{ fontSize: 12, color: "#5a7566" }}>{FOOD_TIPOS.filter((t) => foodVenues.some((v) => v.tipo === t)).length} tipos en uso</div></div>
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
          const on = cat === t;
          return (
            <button key={t} type="button" aria-pressed={on} onClick={() => setCat(on ? "" : t)} title={on ? "Quitar filtro" : `Filtrar la tabla por ${t}`}
              style={{ padding: "6px 14px", borderRadius: 20, fontSize: 13, fontWeight: 700, background: badge.bg, color: badge.color, cursor: "pointer", fontFamily: "inherit", border: `2px solid ${on ? badge.color : "transparent"}`, opacity: cat && !on ? 0.5 : 1 }}>
              {t}: {n}
            </button>
          );
        })}
        {cat && <button type="button" onClick={() => setCat("")} style={{ background: "none", border: "none", cursor: "pointer", color: "#009D91", fontWeight: 700, fontSize: 13, fontFamily: "inherit" }}>Quitar filtro</button>}
      </div>

      {/* Tabla zonas × tipos (celdas clickeables → SlideOver) */}
      <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#F2E5C8" }}>
              <th style={th}>Zona</th>
              {PLACE_TIPOS.map((t) => <th key={t} style={{ ...th, textAlign: "center" }}>{t}</th>)}
              <th style={{ ...th, textAlign: "center" }}>Lugares</th>
              <th style={{ ...th, textAlign: "center" }}>Actividades</th>
              <th style={{ ...th, textAlign: "center" }}>Precios</th>
              <th style={{ ...th, textAlign: "center" }}>Gastronomía</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d, i) => {
                const ps = placesOf(d.id);
                const as_ = ps.flatMap((p) => actsOf(p.id));
                const nLocales = venuesOf(d.id).length;
                const prs = as_.flatMap((a) => pricesByAct.get(a.id) ?? []);
                return (
                  <tr key={d.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                    <td style={{ ...td, fontWeight: 600, color: "#064E3B" }}>{d.nombre}</td>
                    {PLACE_TIPOS.map((t) => {
                      const n = ps.filter((p) => p.tipo === t).length;
                      const badge = TIPO_PLACE_BADGE[t];
                      return (
                        <td key={t} style={{ ...td, textAlign: "center", ...(n > 0 ? clickable : {}) }}
                          onClick={() => open(d, "placeTipo", t, n > 0)}
                          title={n > 0 ? `Ver ${n} ${t} de ${d.nombre}` : undefined}>
                          {n > 0 ? <span style={{ padding: "2px 9px", borderRadius: 12, fontSize: 12, fontWeight: 700, background: badge.bg, color: badge.color }}>{n}</span> : <span style={{ color: "#d1cdc2" }}>—</span>}
                        </td>
                      );
                    })}
                    <td style={{ ...td, textAlign: "center", fontWeight: 700, ...clickable }} onClick={() => open(d, "lugares")} title={`Ver lugares de ${d.nombre}`}>
                      <span style={{ textDecoration: "underline", textDecorationColor: "#cbd5cc", textUnderlineOffset: 3 }}>{ps.length}</span>
                    </td>
                    <td style={{ ...td, textAlign: "center", ...(as_.length ? clickable : {}) }} onClick={() => open(d, "actividades", undefined, as_.length > 0)} title={as_.length ? `Ver actividades de ${d.nombre}` : undefined}>
                      {as_.length ? <span style={{ textDecoration: "underline", textDecorationColor: "#cbd5cc", textUnderlineOffset: 3 }}>{as_.length}</span> : <span style={{ color: "#d1cdc2" }}>—</span>}
                    </td>
                    <td style={{ ...td, textAlign: "center", ...(prs.length ? clickable : {}) }} onClick={() => open(d, "precios", undefined, prs.length > 0)} title={prs.length ? `Ver precios de ${d.nombre}` : undefined}>
                      {prs.length ? <span style={{ textDecoration: "underline", textDecorationColor: "#cbd5cc", textUnderlineOffset: 3 }}>{prs.length}</span> : <span style={{ color: "#d1cdc2" }}>—</span>}
                    </td>
                    <td style={{ ...td, textAlign: "center", ...(nLocales ? clickable : {}) }} onClick={() => open(d, "gastronomia", undefined, nLocales > 0)}
                      title={nLocales ? `Ver ${nLocales} restaurantes y bares de ${d.nombre}` : undefined}>
                      {nLocales ? <span style={{ padding: "2px 9px", borderRadius: 12, fontSize: 12, fontWeight: 700, background: TIPO_ACTIVITY_BADGE.GASTRONOMIA.bg, color: TIPO_ACTIVITY_BADGE.GASTRONOMIA.color }}>{nLocales}</span> : <span style={{ color: "#d1cdc2" }}>—</span>}
                    </td>
                  </tr>
                );
              })}
            {rows.length === 0 && (
              <tr><td colSpan={10} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>{cat ? `Ninguna zona tiene actividades de ${cat}` : "Aún no hay lugares cargados en ninguna zona"}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: 12, color: "#5a7566", marginTop: 10 }}>
        Haz clic en cualquier número de la matriz para ver el detalle. Las consultas por zona usan índices GSI (placesByDestino, activitiesByPlace, pricesByActivity).
      </p>

      <FoodSection venues={foodVenues} dests={dests} loading={foodLoading} />

      <SlideOver open={!!detail} onClose={() => { setDetail(null); setDrill(null); }} title={detailTitle} width={540}>
        {renderDetail()}
      </SlideOver>
    </div>
  );
}
