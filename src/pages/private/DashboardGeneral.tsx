import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../lib/amplify-client";

// Dashboard BI de /panel — réplica funcional de rutabrasil_admin_dashboard_v2
// con datos 100% reales de la API:
//  - Viajes: GSI tripsBySource (source="planner-web" + rango de createdAt)
//  - Monedas: GSI ratesByMoneda (última tasa DESC por moneda)
//  - Catálogo: listas acotadas (418/416/727 items) agregadas en el cliente

const Q_DASHBOARD = `
  query Dashboard($desde: String) {
    trips: tripsBySource(source: "planner-web", createdAt: { ge: $desde }, limit: 1000) {
      items { createdAt paisOrigen destino nombre email telefono marketing presupuestoTotalBRL }
    }
    shared: listSharedTrips(limit: 1000) { items { createdAt } }
    dests: listDestinations(limit: 100) { items { id nombre updatedAt } }
    places: listPlaces(limit: 1000) { items { id destinoId tipo updatedAt } }
    acts: listActivities(limit: 1000) { items { id placeId tipo updatedAt } }
    prices: listPriceEntries(limit: 1000) { items { activityId temporada precioBRL fechaFin updatedAt } }
    sources: listDataSources(limit: 500) { items { updatedAt } }
    clp: ratesByMoneda(moneda: "CLP", sortDirection: DESC, limit: 1) { items { moneda valorPorBRL fechaActualizacion } }
    ars: ratesByMoneda(moneda: "ARS", sortDirection: DESC, limit: 1) { items { moneda valorPorBRL fechaActualizacion } }
    usd: ratesByMoneda(moneda: "USD", sortDirection: DESC, limit: 1) { items { moneda valorPorBRL fechaActualizacion } }
    uyu: ratesByMoneda(moneda: "UYU", sortDirection: DESC, limit: 1) { items { moneda valorPorBRL fechaActualizacion } }
    pen: ratesByMoneda(moneda: "PEN", sortDirection: DESC, limit: 1) { items { moneda valorPorBRL fechaActualizacion } }
  }
`;

interface Trip { createdAt: string; paisOrigen?: string | null; destino: string; nombre?: string | null; email?: string | null; telefono?: string | null; marketing?: boolean | null; presupuestoTotalBRL?: number | null }
interface Rate { moneda: string; valorPorBRL: number; fechaActualizacion: string }
interface Data {
  trips: Trip[]; shared: { createdAt: string }[];
  dests: { id: string; nombre: string; updatedAt: string }[];
  places: { id: string; destinoId: string; tipo: string; updatedAt: string }[];
  acts: { id: string; placeId: string; tipo: string; updatedAt: string }[];
  prices: { activityId: string; temporada?: string | null; precioBRL: number; fechaFin?: string | null; updatedAt: string }[];
  sources: { updatedAt: string }[];
  rates: Rate[];
}

export const fmt = (n: number) => Math.round(n).toLocaleString("es-CL");
const brl = (n: number) => "R$ " + n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fecha = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const fechaHora = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("es-CL", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

export const cardS: React.CSSProperties = { background: "white", border: "1px solid #e1e8e3", borderRadius: 13, padding: 20, minWidth: 0, boxShadow: "0 2px 5px #064e3b05" };
export const mutedS: React.CSSProperties = { color: "#72847c", fontSize: 12 };
export const h2S: React.CSSProperties = { fontSize: 17, margin: "0 0 15px", color: "#18352d" };
const thS: React.CSSProperties = { textAlign: "left", padding: "11px 10px", borderBottom: "1px solid #edf1ee", fontSize: 11, color: "#71837a", textTransform: "uppercase" };
const tdS: React.CSSProperties = { textAlign: "left", padding: "11px 10px", borderBottom: "1px solid #edf1ee", fontSize: 13 };
const TIPO_COLORS: Record<string, string> = { PLAYA: "#dff4f1", SECTOR: "#f2e5c8", MUSEO: "#eee5ff", ATRACCION: "#ffc928", PARQUE: "#dcf8e6" };

// Bandera emoji desde el código ISO del país (misma técnica que el sitio público)
const flagOf = (iso: string) => String.fromCodePoint(...[...iso].map((c) => 127397 + c.charCodeAt(0)));
const PAIS_MONEDA: Record<string, string> = { CLP: "CL", ARS: "AR", USD: "US", UYU: "UY", PEN: "PE", COP: "CO", BOB: "BO", PYG: "PY", MXN: "MX", EUR: "EU", GBP: "GB" };

export function Metric({ label, value, desc }: { label: string; value: string; desc: string }) {
  return (
    <div style={cardS}>
      <div style={mutedS}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 750, letterSpacing: -1, margin: "9px 0", color: "#18352d" }}>{value}</div>
      <span style={mutedS}>{desc}</span>
    </div>
  );
}

export function Bars({ items }: { items: [string, number][] }) {
  const max = Math.max(1, ...items.map((x) => x[1]));
  return (
    <>
      {items.map(([n, v]) => (
        <div key={n}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13, color: "#18352d" }}>
            <span>{n}</span><b>{fmt(v)}</b>
          </div>
          <div style={{ height: 9, background: "#edf2ef", borderRadius: 8, overflow: "hidden", margin: "7px 0 14px" }}>
            <div style={{ height: "100%", width: `${(v / max) * 100}%`, background: "#009d91", borderRadius: 8 }} />
          </div>
        </div>
      ))}
      {items.length === 0 && <p style={mutedS}>Sin datos en el período.</p>}
    </>
  );
}

export function TrendChart({ buckets }: { buckets: { label: string; count: number }[] }) {
  const max = Math.max(1, ...buckets.map((b) => b.count));
  const step = 528 / Math.max(1, buckets.length - 1);
  const pts = buckets.map((b, i) => `${45 + i * step},${190 - (b.count / max) * 150}`);
  return (
    <svg viewBox="0 0 610 225" style={{ width: "100%", height: "auto" }} role="img" aria-label="Evolución de viajes creados">
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <line x1="45" y1={40 + i * 50} x2="585" y2={40 + i * 50} stroke="#e3ebe6" />
          <text x="2" y={44 + i * 50} fontSize="11" fill="#71837a">{fmt(max - (i * max) / 3)}</text>
        </g>
      ))}
      <polygon points={`45,190 ${pts.join(" ")} 573,190`} fill="#009d91" opacity=".12" />
      <polyline points={pts.join(" ")} fill="none" stroke="#009d91" strokeWidth="3" strokeLinejoin="round" />
      {buckets.map((b, i) => (
        <circle key={i} cx={45 + i * step} cy={190 - (b.count / max) * 150} r="4" fill="#009d91">
          <title>{`${b.label}: ${b.count} viajes`}</title>
        </circle>
      ))}
      <text x="45" y="213" fontSize="11" fill="#71837a">{buckets[0]?.label}</text>
      <text x="470" y="213" fontSize="11" fill="#71837a">{buckets[buckets.length - 1]?.label}</text>
    </svg>
  );
}

function downloadCsv(rows: (string | number)[][], name: string) {
  const csv = rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

const PAIS_FILTROS = [["all", "Todos los mercados"], ["Chile", "Chile"], ["Argentina", "Argentina"], ["other", "Otros países"]] as const;

export default function DashboardGeneral({ mode = "actual" }: { mode?: "actual" | "inventario" }) {
  const [period, setPeriod] = useState(30);
  const [pais, setPais] = useState<string>("all");
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const desde = new Date(Date.now() - 90 * 86400000).toISOString(); // techo del filtro: 90 días
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const res = await (client as any).graphql({ query: Q_DASHBOARD, variables: { desde } });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const d = (res as any).data;
        setData({
          trips: d?.trips?.items ?? [], shared: d?.shared?.items ?? [],
          dests: d?.dests?.items ?? [], places: d?.places?.items ?? [],
          acts: d?.acts?.items ?? [], prices: d?.prices?.items ?? [],
          sources: d?.sources?.items ?? [],
          rates: [d?.clp, d?.ars, d?.usd, d?.uyu, d?.pen].flatMap((r) => r?.items ?? []),
        });
      } catch {
        toast.error("Error cargando el dashboard");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const view = useMemo(() => {
    if (!data) return null;
    const desde = Date.now() - period * 86400000;
    const inPais = (t: Trip) =>
      pais === "all" ? true :
      pais === "other" ? t.paisOrigen !== "Chile" && t.paisOrigen !== "Argentina" :
      t.paisOrigen === pais;
    const trips = data.trips.filter((t) => new Date(t.createdAt).getTime() >= desde && inPais(t));
    const shared = data.shared.filter((s) => new Date(s.createdAt).getTime() >= desde);

    const completos = trips.filter((t) => t.nombre && t.email && t.telefono);
    const marketing = trips.filter((t) => t.marketing);
    const totalBRL = trips.reduce((s, t) => s + (t.presupuestoTotalBRL ?? 0), 0);

    // Tendencia: 12 cubetas a lo largo del período
    const buckets = Array.from({ length: 12 }, (_, i) => {
      const start = desde + (i * period * 86400000) / 12;
      const end = desde + ((i + 1) * period * 86400000) / 12;
      return {
        label: new Date(start).toLocaleDateString("es-CL", { day: "2-digit", month: "short" }),
        count: trips.filter((t) => { const ts = new Date(t.createdAt).getTime(); return ts >= start && ts < end; }).length,
      };
    });

    const countBy = (arr: string[]) => {
      const m = new Map<string, number>();
      for (const k of arr) m.set(k, (m.get(k) ?? 0) + 1);
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    const porPais = countBy(trips.map((t) => t.paisOrigen ?? "Sin dato"));
    const porDestino = countBy(trips.map((t) => t.destino)).slice(0, 5);

    // Catálogo (independiente de los filtros comerciales)
    const placesByDest = new Map<string, Data["places"]>();
    for (const p of data.places) {
      if (!placesByDest.has(p.destinoId)) placesByDest.set(p.destinoId, []);
      placesByDest.get(p.destinoId)!.push(p);
    }
    const actsByPlace = new Map<string, number>();
    for (const a of data.acts) actsByPlace.set(a.placeId, (actsByPlace.get(a.placeId) ?? 0) + 1);
    const pricesByAct = new Map<string, number>();
    for (const pr of data.prices) pricesByAct.set(pr.activityId, (pricesByAct.get(pr.activityId) ?? 0) + 1);
    const placeDest = new Map(data.places.map((p) => [p.id, p.destinoId]));
    const actPlace = new Map(data.acts.map((a) => [a.id, a.placeId]));
    const actsDest = new Map<string, number>();
    const pricesDest = new Map<string, number>();
    for (const a of data.acts) {
      const d = placeDest.get(a.placeId);
      if (d) actsDest.set(d, (actsDest.get(d) ?? 0) + 1);
    }
    for (const pr of data.prices) {
      const d = placeDest.get(actPlace.get(pr.activityId) ?? "");
      if (d) pricesDest.set(d, (pricesDest.get(d) ?? 0) + 1);
    }
    const hoy = new Date().toISOString().slice(0, 10);
    const vencidos = data.prices.filter((p) => p.fechaFin && p.fechaFin < hoy).length;
    const sinActividades = data.places.filter((p) => !actsByPlace.has(p.id)).length;
    const sinPrecios = data.acts.filter((a) => !pricesByAct.has(a.id)).length;
    const conPrecio = data.prices.filter((p) => p.precioBRL > 0);
    const precioProm = conPrecio.length ? conPrecio.reduce((s, p) => s + p.precioBRL, 0) / conPrecio.length : 0;
    const baja = data.prices.filter((p) => p.temporada === "BAJA").length;
    const alta = data.prices.filter((p) => p.temporada === "ALTA").length;
    const tiposAct = countBy(data.acts.map((a) => a.tipo));
    const lugaresConAct = new Set(data.acts.map((a) => a.placeId)).size;

    const catalogRows = data.dests
      .map((d) => {
        const pls = placesByDest.get(d.id) ?? [];
        const tipos = (t: string) => pls.filter((p) => p.tipo === t).length;
        return { nombre: d.nombre, PLAYA: tipos("PLAYA"), SECTOR: tipos("SECTOR"), MUSEO: tipos("MUSEO"), ATRACCION: tipos("ATRACCION"), PARQUE: tipos("PARQUE"), lugares: pls.length, actividades: actsDest.get(d.id) ?? 0, precios: pricesDest.get(d.id) ?? 0 };
      })
      .sort((a, b) => b.lugares - a.lugares || a.nombre.localeCompare(b.nombre, "es"));

    const maxUpd = (arr: { updatedAt: string }[]) => arr.reduce<string | null>((m, x) => (!m || x.updatedAt > m ? x.updatedAt : m), null);
    const contenidos: [string, string | null][] = [
      ["Destinos", maxUpd(data.dests)], ["Lugares", maxUpd(data.places)], ["Actividades", maxUpd(data.acts)],
      ["Precios", maxUpd(data.prices)], ["Fuentes", maxUpd(data.sources)],
    ];

    return { trips, shared, completos, marketing, totalBRL, buckets, porPais, porDestino, vencidos, sinActividades, sinPrecios, precioProm, baja, alta, tiposAct, lugaresConAct, catalogRows, contenidos, conPrecio: conPrecio.length };
  }, [data, period, pais]);

  if (loading || !view || !data) {
    return <div style={{ textAlign: "center", padding: 60, color: "#5a7566" }}>Cargando indicadores…</div>;
  }

  const catalogVisible = view.catalogRows.filter((r) => r.nombre.toLowerCase().includes(search.toLowerCase()));
  const conversionPerfil = view.trips.length ? (view.completos.length / view.trips.length) * 100 : 0;

  const exportGeneral = () => downloadCsv([
    ["Métrica", "Valor"],
    ["Período (días)", period], ["Mercado", pais],
    ["Viajes creados", view.trips.length], ["Registros completos", view.completos.length],
    ["Opt-in marketing", view.marketing.length], ["Viajes compartidos", view.shared.length],
    ["Presupuesto planificado BRL", Math.round(view.totalBRL)],
    ...view.porPais.map(([n, v]) => [`Viajes desde ${n}`, v] as [string, number]),
    ...view.porDestino.map(([n, v]) => [`Destino ${n}`, v] as [string, number]),
  ], "rutabrasil-dashboard.csv");

  const exportCatalogo = () => downloadCsv([
    ["Zona", "Playa", "Sector", "Museo", "Atracción", "Parque", "Lugares", "Actividades", "Precios"],
    ...catalogVisible.map((r) => [r.nombre, r.PLAYA, r.SECTOR, r.MUSEO, r.ATRACCION, r.PARQUE, r.lugares, r.actividades, r.precios]),
  ], "catalogo-rutabrasil.csv");

  const inventario = (
    <>
      {/* Inventario del catálogo */}
      <div style={{ margin: "30px 0 12px" }}>
        <h2 style={{ fontSize: 22, margin: 0, color: "#064E3B" }}>Inventario y calidad del catálogo turístico</h2>
        <p style={{ color: "#667b72" }}>Datos en vivo de la base · inventario independiente de los filtros comerciales.</p>
      </div>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", marginBottom: 16 }}>
        <Metric label="Zonas (destinos)" value={fmt(data.dests.length)} desc={`${view.catalogRows.filter((r) => r.lugares > 0).length} con lugares cargados`} />
        <Metric label="Lugares" value={fmt(data.places.length)} desc="5 tipos en uso" />
        <Metric label="Actividades" value={fmt(data.acts.length)} desc={`En ${view.lugaresConAct} lugares`} />
        <Metric label="Registros de precio" value={fmt(data.prices.length)} desc={`${view.baja} baja · ${view.alta} alta`} />
        <Metric label="Precio promedio" value={brl(view.precioProm)} desc={`Sobre ${view.conPrecio} precios > 0`} />
      </div>
      {(view.vencidos > 0 || view.sinActividades > 0) && (
        <div style={{ background: "#fff7df", border: "1px solid #f1dfaa", padding: "11px 15px", borderRadius: 9, marginBottom: 18, color: "#795d1a" }}>
          <b>Datos por completar</b><br />
          {view.sinActividades} lugares sin actividades · {view.vencidos} precios con vigencia vencida
        </div>
      )}
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", margin: "15px 0" }}>
        {view.tiposAct.map(([t, n]) => (
          <span key={t} style={{ background: "#f2e5c8", padding: "5px 8px", borderRadius: 6, fontSize: 11 }}>
            {t.charAt(0) + t.slice(1).toLowerCase()}: {n}
          </span>
        ))}
      </div>
      <div style={cardS}>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 15 }}>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar zona…" aria-label="Buscar zona"
            style={{ padding: 10, border: "1px solid #dce5df", borderRadius: 8 }} />
          <button onClick={exportCatalogo} style={{ border: "1px solid #dce5df", background: "white", borderRadius: 8, padding: 10, color: "#18352d", cursor: "pointer" }}>
            Exportar catálogo CSV
          </button>
          <span style={mutedS}>{catalogVisible.length} zonas visibles</span>
        </div>
        <div style={{ overflow: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%", whiteSpace: "nowrap" }}>
            <thead>
              <tr>{["Zona", "Playa", "Sector", "Museo", "Atracción", "Parque", "Lugares", "Actividades", "Precios"].map((h, i) => (
                <th key={h} style={{ ...thS, background: "#f2e5c8", color: "#064e3b", textAlign: i ? "center" : "left" }}>{h}</th>
              ))}</tr>
            </thead>
            <tbody>
              {catalogVisible.map((r, idx) => (
                <tr key={r.nombre} style={{ background: idx % 2 ? "#fafaf6" : "white" }}>
                  <td style={{ ...tdS, fontWeight: 650, color: "#064e3b" }}>{r.nombre}</td>
                  {(["PLAYA", "SECTOR", "MUSEO", "ATRACCION", "PARQUE"] as const).map((t) => (
                    <td key={t} style={{ ...tdS, textAlign: "center" }}>
                      {r[t] ? <span style={{ display: "inline-block", minWidth: 24, borderRadius: 20, padding: "2px 7px", fontWeight: 700, background: TIPO_COLORS[t] }}>{r[t]}</span> : "—"}
                    </td>
                  ))}
                  <td style={{ ...tdS, textAlign: "center" }}>{r.lugares}</td>
                  <td style={{ ...tdS, textAlign: "center" }}>{r.actividades}</td>
                  <td style={{ ...tdS, textAlign: "center" }}>{r.precios}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );

  if (mode === "inventario") return <div style={{ maxWidth: 1600 }}>{inventario}</div>;

  return (
    <div style={{ maxWidth: 1600 }}>
      {/* Encabezado + filtros */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 20 }}>
        <div>
          <div style={mutedS}>BUSINESS INTELLIGENCE / RUTABRASIL.CO</div>
          <h1 style={{ fontSize: 30, margin: "5px 0", color: "#064E3B" }}>Visión general</h1>
          <p style={{ color: "#667b72", margin: 0 }}>El pulso de tu negocio, en un solo lugar.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <select value={period} onChange={(e) => setPeriod(Number(e.target.value))} aria-label="Período"
            style={{ border: "1px solid #dce5df", background: "white", borderRadius: 8, padding: 10, color: "#18352d" }}>
            <option value={7}>Últimos 7 días</option>
            <option value={30}>Últimos 30 días</option>
            <option value={90}>Últimos 90 días</option>
          </select>
          <select value={pais} onChange={(e) => setPais(e.target.value)} aria-label="Mercado"
            style={{ border: "1px solid #dce5df", background: "white", borderRadius: 8, padding: 10, color: "#18352d" }}>
            {PAIS_FILTROS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <button onClick={exportGeneral} style={{ background: "#064e3b", color: "white", border: 0, borderRadius: 8, padding: "10px 15px", cursor: "pointer" }}>
            ↓ Exportar CSV
          </button>
        </div>
      </div>

      {/* Métricas */}
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginBottom: 16 }}>
        <Metric label="Viajes creados" value={fmt(view.trips.length)} desc="RutaPlanner · período seleccionado" />
        <Metric label="Registros completos" value={fmt(view.completos.length)} desc="Nombre, email y WhatsApp" />
        <Metric label="Conversión a perfil" value={`${conversionPerfil.toFixed(1).replace(".", ",")}%`} desc="Registros completos / viajes" />
        <Metric label="Presupuesto planificado" value={brl(view.totalBRL)} desc="Suma de presupuestos de los viajes" />
      </div>

      {/* Tendencia + embudo */}
      <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 16, marginBottom: 16 }}>
        <div style={cardS}><h2 style={h2S}>Evolución de viajes creados</h2><TrendChart buckets={view.buckets} /></div>
        <div style={cardS}>
          <h2 style={h2S}>Embudo de RutaPlanner</h2>
          <Bars items={[
            ["Viajes creados", view.trips.length],
            ["Registros completos", view.completos.length],
            ["Opt-in marketing", view.marketing.length],
            ["Viajes compartidos", view.shared.length],
          ]} />
        </div>
      </div>

      {/* Países + destinos */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
        <div style={cardS}><h2 style={h2S}>Viajes creados por país de origen</h2><Bars items={view.porPais} /></div>
        <div style={cardS}><h2 style={h2S}>Destinos más elegidos · viajes</h2><Bars items={view.porDestino} /></div>
      </div>

      {/* Producto */}
      <div style={cardS}>
        <h2 style={h2S}>Rendimiento de productos</h2>
        <table style={{ borderCollapse: "collapse", width: "100%" }}>
          <thead><tr>{["Producto", "Viajes creados", "Registros", "Presupuesto BRL", "Estado"].map((h) => <th key={h} style={thS}>{h}</th>)}</tr></thead>
          <tbody><tr>
            <td style={tdS}>RutaPlanner</td>
            <td style={tdS}>{fmt(view.trips.length)}</td>
            <td style={tdS}>{fmt(view.completos.length)}</td>
            <td style={tdS}>{brl(view.totalBRL)}</td>
            <td style={tdS}><span style={{ background: "#e7f5ed", color: "#08775b", padding: "4px 8px", borderRadius: 5, fontSize: 11 }}>Piloto</span></td>
          </tr></tbody>
        </table>
      </div>

      {/* Alertas */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, margin: "16px 0" }}>
        <div style={cardS}>
          <h2 style={h2S}>Centro de decisiones</h2>
          <div style={{ padding: "12px 0", borderBottom: "1px solid #edf1ee" }}>
            <b style={{ display: "block", marginBottom: 4 }}>Optimizar conversión del planner</b>
            <span style={mutedS}>{view.trips.length - view.completos.length} viajes del período quedaron sin perfil completo.</span>
          </div>
          <div style={{ padding: "12px 0" }}>
            <b style={{ display: "block", marginBottom: 4 }}>Privacidad de viajeros</b>
            <span style={mutedS}>Este panel muestra métricas agregadas, no datos personales.</span>
          </div>
        </div>
        <div style={cardS}>
          <h2 style={h2S}>Prioridades operativas</h2>
          <div style={{ padding: "12px 0", borderBottom: "1px solid #edf1ee" }}>
            <b style={{ display: "block", marginBottom: 4 }}>Calidad del catálogo</b>
            <span style={{ color: "#946400", fontWeight: 600 }}>
              {view.vencidos} precios vencidos · {view.sinActividades} lugares sin actividades · {view.sinPrecios} actividades sin precios
            </span>
          </div>
          <div style={{ padding: "12px 0" }}>
            <b style={{ display: "block", marginBottom: 4 }}>Cobertura</b>
            <span style={mutedS}>{data.dests.length} destinos · {view.lugaresConAct} lugares con actividades cargadas.</span>
          </div>
        </div>
      </div>

      {/* Actualizaciones */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
        <div style={cardS}>
          <h2 style={h2S}>Últimas actualizaciones de contenidos</h2>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr>{["Contenido", "Última actualización", "Estado"].map((h) => <th key={h} style={thS}>{h}</th>)}</tr></thead>
            <tbody>
              {view.contenidos.map(([n, f]) => (
                <tr key={n}>
                  <td style={tdS}>{n}</td>
                  <td style={tdS}>{fecha(f)}</td>
                  <td style={tdS}>{f ? <span style={{ background: "#e7f5ed", color: "#08775b", padding: "4px 8px", borderRadius: 5, fontSize: 11 }}>Al día</span> : "Por verificar"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={cardS}>
          <h2 style={h2S}>Últimas actualizaciones de monedas</h2>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr>{["Par", "Última tasa", "Fecha y hora", "Estado"].map((h) => <th key={h} style={thS}>{h}</th>)}</tr></thead>
            <tbody>
              {data.rates.map((r) => {
                const horas = (Date.now() - new Date(r.fechaActualizacion).getTime()) / 36e5;
                return (
                  <tr key={r.moneda}>
                    <td style={tdS}>
                      <span style={{ marginRight: 6 }}>{flagOf(PAIS_MONEDA[r.moneda] ?? "UN")}</span>BRL/{r.moneda}
                    </td>
                    <td style={tdS}>{r.valorPorBRL >= 10 ? r.valorPorBRL.toFixed(1) : r.valorPorBRL.toFixed(3)}</td>
                    <td style={tdS}>{fechaHora(r.fechaActualizacion)}</td>
                    <td style={tdS}>
                      <span style={{ background: horas < 48 ? "#e7f5ed" : "#fee2e2", color: horas < 48 ? "#08775b" : "#dc2626", padding: "4px 8px", borderRadius: 5, fontSize: 11 }}>
                        {horas < 48 ? "Vigente" : "Desactualizada"}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {data.rates.length === 0 && <tr><td style={tdS} colSpan={4}>Sin tasas registradas.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
