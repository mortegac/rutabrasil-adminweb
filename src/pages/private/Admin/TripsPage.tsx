import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import { Trash2, Eye } from "lucide-react";
import SlideOver from "../../../components/ui/SlideOver";
import DateRangeFilters from "../../../components/ui/DateRangeFilters";
import FilterField from "../../../components/ui/FilterField";
import StatCards from "../../../components/ui/StatCards";
import DayGroupedTable from "../../../components/ui/DayGroupedTable";
import { filterControlStyle, filterSelectStyle } from "../../../components/ui/filterStyles";
import { useDateRange } from "../../../hooks/useDateRange";
import { useTripsInRange } from "../../../hooks/useTripsInRange";
import { countBy, topLine } from "../../../lib/dateRange";
import { usePermissions } from "../../../hooks/usePermissions";
import { brl } from "../Catalog/catalogShared";

// Viajes creados en el planner público (modelo PlannerTrip).

// Campos pedidos al GSI tripsBySource (rango de createdAt, ver useTripsInRange).
const TRIP_FIELDS = `
  id createdAt nombre email prefijo telefono fechaInicio paisOrigen destino dias adultos ninos
  ritmo nivelPresupuesto presupuestoTotalBRL interesesJson
  monedaCliente valorRealMoneda fechaTasa itinerarioJson source
`;
const LOAD_ERROR = "Error cargando viajes";

const DELETE_TRIP = `
  mutation DeletePlannerTrip($input: DeletePlannerTripInput!) {
    deletePlannerTrip(input: $input) { id }
  }
`;

interface Trip {
  id: string;
  createdAt: string;
  nombre?: string | null;
  email?: string | null;
  prefijo?: string | null;
  telefono?: string | null;
  fechaInicio?: string | null;
  paisOrigen?: string | null;
  destino: string;
  dias: number;
  adultos?: number | null;
  ninos?: number | null;
  ritmo?: string | null;
  nivelPresupuesto?: string | null;
  presupuestoTotalBRL?: number | null;
  interesesJson?: string | null;
  monedaCliente?: string | null;
  valorRealMoneda?: number | null;
  fechaTasa?: string | null;
  itinerarioJson?: string | null;
  source?: string | null;
}

interface DiaItinerario {
  dia: number;
  tema: string;
  actividades: { title: string; time: string; cost: number }[];
}

const telefonoDe = (t: Trip) => (t.telefono ? `${t.prefijo ? t.prefijo + " " : ""}${t.telefono}` : "—");
const validYmd = (v?: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(`${v}T00:00:00Z`));
const addDays = (ymd: string, n: number) => { const d = new Date(`${ymd}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fechaDia = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("es-CL", { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export default function TripsPage() {
  const { isAdmin } = usePermissions();
  const dates = useDateRange();
  const { items, setItems, loading } = useTripsInRange<Trip>(TRIP_FIELDS, dates.range, LOAD_ERROR);
  const [search, setSearch] = useState("");
  const [filterDestino, setFilterDestino] = useState("");
  const [detail, setDetail] = useState<Trip | null>(null);

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar este viaje del registro?")) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: DELETE_TRIP, variables: { input: { id } } });
      setItems((prev) => prev.filter((t) => t.id !== id));
      toast.success("Viaje eliminado");
    } catch {
      toast.error("Error eliminando viaje");
    }
  }

  const destinos = useMemo(() => [...new Set(items.map((t) => t.destino))].sort(), [items]);
  const filtered = useMemo(() => items.filter((t) => {
    const q = search.toLowerCase();
    const matchQ = !q || (t.email ?? "").toLowerCase().includes(q) || (t.nombre ?? "").toLowerCase().includes(q) || (t.paisOrigen ?? "").toLowerCase().includes(q);
    const matchD = !filterDestino || t.destino === filterDestino;
    return matchQ && matchD;
  }), [items, search, filterDestino]);

  const stats = useMemo(() => {
    const origenes = countBy(filtered, (t) => t.paisOrigen);
    const dests = countBy(filtered, (t) => t.destino);
    const personas = filtered.reduce((sum, t) => sum + (t.adultos ?? 0) + (t.ninos ?? 0), 0);
    const promedio = filtered.length ? personas / filtered.length : 0;
    return [
      { label: "Itinerarios creados", value: filtered.length, detail: `${dates.desde} → ${dates.hasta}` },
      { label: "Por país de origen", value: origenes.length, detail: topLine(origenes) },
      { label: "Por destino", value: dests.length, detail: topLine(dests) },
      { label: "Personas", value: personas, detail: `${promedio.toFixed(1)} personas por itinerario en promedio` },
    ];
  }, [filtered, dates.desde, dates.hasta]);

  const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });

  let detalleItinerario: DiaItinerario[] = [];
  if (detail?.itinerarioJson) {
    try { detalleItinerario = JSON.parse(detail.itinerarioJson); } catch { detalleItinerario = []; }
  }
  let intereses: string[] = [];
  if (detail?.interesesJson) {
    try { intereses = JSON.parse(detail.interesesJson); } catch { intereses = []; }
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Viajes del planner</h1>
        <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>Itinerarios creados en el planner público</p>
      </div>

      <DateRangeFilters range={dates}>
        <FilterField label="Buscar" htmlFor="filtro-buscar" grow>
          <input id="filtro-buscar" type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Cliente, email o país..." style={{ ...filterControlStyle, width: "100%" }} />
        </FilterField>
        <FilterField label="Destino" htmlFor="filtro-destino">
          <select id="filtro-destino" value={filterDestino} onChange={(e) => setFilterDestino(e.target.value)} style={filterSelectStyle}>
            <option value="">Todos los destinos</option>
            {destinos.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </FilterField>
      </DateRangeFilters>

      <StatCards cards={stats} />

      <DayGroupedTable
        title="Itinerarios"
        subtitle="Del más reciente al más antiguo, agrupados por día de creación"
        columns={["Fecha", "Cliente", "Teléfono", "Origen", "Destino", "Días", "Grupo", "Total BRL", "Tasa cliente", "Acciones"]}
        rows={filtered}
        getKey={(t) => t.id}
        getDate={(t) => t.createdAt}
        noun={{ singular: "itinerario", plural: "itinerarios" }}
        loading={loading}
        emptyMessage={dates.error ? "Corrige el rango de fechas para ver los itinerarios." : "No hay itinerarios registrados en el rango de fechas seleccionado."}
        renderCells={(t) => (
          <>
            <td style={{ padding: "11px 16px", color: "#5a7566", fontSize: 13, whiteSpace: "nowrap" }}>{fecha(t.createdAt)}</td>
            <td style={{ padding: "11px 16px" }}>
              <div style={{ fontWeight: 600, color: "#064E3B", fontSize: 14 }}>{t.nombre || "Anónimo"}</div>
              <div style={{ fontSize: 12, color: "#5a7566" }}>{t.email || "—"}</div>
            </td>
            <td style={{ padding: "11px 16px", color: "#18372e", fontSize: 13, whiteSpace: "nowrap" }}>{telefonoDe(t)}</td>
            <td style={{ padding: "11px 16px", color: "#5a7566", fontSize: 14 }}>{t.paisOrigen ?? "—"}</td>
            <td style={{ padding: "11px 16px", fontWeight: 600, color: "#064E3B", fontSize: 14 }}>{t.destino}</td>
            <td style={{ padding: "11px 16px", textAlign: "center", color: "#18372e" }}>{t.dias}</td>
            <td style={{ padding: "11px 16px", color: "#5a7566", fontSize: 14, whiteSpace: "nowrap" }}>
              {(t.adultos ?? 0)}A{t.ninos ? ` + ${t.ninos}N` : ""}
            </td>
            <td style={{ padding: "11px 16px", fontWeight: 700, color: "#064E3B", whiteSpace: "nowrap" }}>{brl(t.presupuestoTotalBRL)}</td>
            <td style={{ padding: "11px 16px", color: "#5a7566", fontSize: 13, whiteSpace: "nowrap" }}>
              {t.monedaCliente && t.valorRealMoneda ? `1 BRL = ${t.valorRealMoneda >= 10 ? t.valorRealMoneda.toFixed(1) : t.valorRealMoneda.toFixed(2)} ${t.monedaCliente}` : "—"}
            </td>
            <td style={{ padding: "11px 16px" }}>
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => setDetail(t)} aria-label="Ver detalle" style={{ padding: "6px 10px", background: "#e6f4f3", border: "none", borderRadius: 6, cursor: "pointer", color: "#009D91" }}><Eye size={14} /></button>
                {isAdmin && (
                  <button onClick={() => void handleDelete(t.id)} aria-label="Eliminar" style={{ padding: "6px 10px", background: "#fee2e2", border: "none", borderRadius: 6, cursor: "pointer", color: "#dc2626" }}><Trash2 size={14} /></button>
                )}
              </div>
            </td>
          </>
        )}
      />

      {/* Detalle del viaje */}
      <SlideOver open={!!detail} onClose={() => setDetail(null)} title={detail ? `${detail.destino} · ${detail.dias} días` : ""} width={520}>
        {detail && (
          <div style={{ fontSize: 14, color: "#18372e" }}>
            <p style={{ margin: "0 0 4px" }}><b>Cliente:</b> {detail.nombre || "Anónimo"} {detail.email ? `· ${detail.email}` : ""}</p>
            <p style={{ margin: "0 0 4px" }}><b>Teléfono:</b> {telefonoDe(detail)}</p>
            <p style={{ margin: "0 0 4px" }}><b>Inicio del viaje:</b> {validYmd(detail.fechaInicio) ? `${fechaDia(detail.fechaInicio)} → fin ${fechaDia(addDays(detail.fechaInicio, Math.max(0, detail.dias - 1)))}` : "Sin fecha definida"}</p>
            <p style={{ margin: "0 0 4px" }}><b>Origen:</b> {detail.paisOrigen ?? "—"} · <b>Creado:</b> {fecha(detail.createdAt)}</p>
            <p style={{ margin: "0 0 4px" }}><b>Perfil:</b> {detail.nivelPresupuesto ?? "—"} · ritmo {detail.ritmo ?? "—"}</p>
            {intereses.length > 0 && <p style={{ margin: "0 0 4px" }}><b>Intereses:</b> {intereses.join(", ")}</p>}
            <p style={{ margin: "0 0 12px" }}>
              <b>Presupuesto:</b> {brl(detail.presupuestoTotalBRL)}
              {detail.monedaCliente && detail.valorRealMoneda && detail.presupuestoTotalBRL ? (
                <> · ≈ {Math.round(detail.presupuestoTotalBRL * detail.valorRealMoneda).toLocaleString("es-CL")} {detail.monedaCliente}
                <span style={{ color: "#5a7566", fontSize: 12 }}> (tasa {detail.valorRealMoneda >= 10 ? detail.valorRealMoneda.toFixed(1) : detail.valorRealMoneda.toFixed(2)} del {detail.fechaTasa ? fecha(detail.fechaTasa) : "—"})</span></>
              ) : null}
            </p>
            {detalleItinerario.map((d) => (
              <div key={d.dia} style={{ borderTop: "1px solid #F2E5C8", padding: "8px 0" }}>
                <b style={{ color: "#064E3B" }}>Día {d.dia}{validYmd(detail.fechaInicio) ? ` · ${fechaDia(addDays(detail.fechaInicio, d.dia - 1))}` : ""}{d.tema ? ` · ${d.tema}` : ""}</b>
                {(d.actividades ?? []).map((a, idx) => (
                  <div key={idx} style={{ fontSize: 13, color: "#5a7566", paddingLeft: 10 }}>
                    {a.time} · {a.title} · {brl(a.cost)}
                  </div>
                ))}
                {(d.actividades ?? []).length === 0 && <div style={{ fontSize: 13, color: "#5a7566", paddingLeft: 10 }}>Día libre</div>}
              </div>
            ))}
          </div>
        )}
      </SlideOver>
    </div>
  );
}
