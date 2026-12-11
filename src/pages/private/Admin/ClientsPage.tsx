import { useMemo, useState } from "react";
import DateRangeFilters from "../../../components/ui/DateRangeFilters";
import FilterField from "../../../components/ui/FilterField";
import StatCards from "../../../components/ui/StatCards";
import DayGroupedTable from "../../../components/ui/DayGroupedTable";
import { filterControlStyle } from "../../../components/ui/filterStyles";
import { useDateRange } from "../../../hooks/useDateRange";
import { useTripsInRange } from "../../../hooks/useTripsInRange";
import { countBy, topLine } from "../../../lib/dateRange";

// Clientes: personas que completaron su perfil en el planner público.
// Derivado de PlannerTrip (un cliente = un email), solo lectura.

const TRIP_FIELDS = "id nombre email prefijo telefono paisOrigen destino createdAt consent marketing";
const LOAD_ERROR = "Error cargando clientes";

interface TripLite {
  id: string;
  nombre?: string | null;
  email?: string | null;
  prefijo?: string | null;
  telefono?: string | null;
  paisOrigen?: string | null;
  destino: string;
  createdAt: string;
  marketing?: boolean | null;
}

interface Cliente {
  email: string;
  nombre: string;
  telefono: string;
  pais: string;
  viajes: number;
  destinos: string[];
  ultimo: string;
  marketing: boolean;
}

export default function ClientsPage() {
  const dates = useDateRange();
  const { items: trips, loading } = useTripsInRange<TripLite>(TRIP_FIELDS, dates.range, LOAD_ERROR);
  const [search, setSearch] = useState("");

  const clientes = useMemo<Cliente[]>(() => {
    const map = new Map<string, Cliente>();
    for (const t of trips) {
      const email = (t.email ?? "").trim().toLowerCase();
      if (!email) continue; // viajes anónimos no son clientes
      const prev = map.get(email);
      const telefono = t.telefono ? `${t.prefijo ?? ""} ${t.telefono}`.trim() : "";
      if (!prev) {
        map.set(email, {
          email,
          nombre: t.nombre ?? "",
          telefono,
          pais: t.paisOrigen ?? "",
          viajes: 1,
          destinos: [t.destino],
          ultimo: t.createdAt,
          marketing: !!t.marketing,
        });
      } else {
        prev.viajes += 1;
        if (!prev.destinos.includes(t.destino)) prev.destinos.push(t.destino);
        if (t.createdAt > prev.ultimo) {
          prev.ultimo = t.createdAt;
          if (t.nombre) prev.nombre = t.nombre;
          if (telefono) prev.telefono = telefono;
          if (t.paisOrigen) prev.pais = t.paisOrigen;
        }
        prev.marketing = prev.marketing || !!t.marketing;
      }
    }
    return [...map.values()].sort((a, b) => b.ultimo.localeCompare(a.ultimo));
  }, [trips]);

  const filtered = useMemo(() => clientes.filter((c) => {
    const q = search.toLowerCase();
    return !q || c.email.includes(q) || c.nombre.toLowerCase().includes(q) || c.pais.toLowerCase().includes(q);
  }), [clientes, search]);

  const stats = useMemo(() => {
    const paises = countBy(filtered, (c) => c.pais);
    const conTel = filtered.filter((c) => c.telefono).length;
    const marketing = filtered.filter((c) => c.marketing).length;
    const pct = (n: number) => (filtered.length ? `${Math.round((n / filtered.length) * 100)}% de los clientes` : "Sin clientes");
    return [
      { label: "Clientes", value: filtered.length, detail: `${dates.desde} → ${dates.hasta}` },
      { label: "Por país", value: paises.length, detail: topLine(paises) },
      { label: "Aceptan marketing", value: marketing, detail: pct(marketing) },
      { label: "Con teléfono", value: conTel, detail: pct(conTel) },
    ];
  }, [filtered, dates.desde, dates.hasta]);

  const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Clientes</h1>
        <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>Personas que completaron su perfil en el planner público</p>
      </div>

      <DateRangeFilters range={dates}>
        <FilterField label="Buscar" htmlFor="filtro-buscar" grow>
          <input id="filtro-buscar" type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre, email o país..." style={{ ...filterControlStyle, width: "100%" }} />
        </FilterField>
      </DateRangeFilters>

      <StatCards cards={stats} />

      <DayGroupedTable
        title="Clientes"
        subtitle={`Agrupados por el día de su último viaje en el rango · ${trips.length} viajes en total`}
        columns={["Cliente", "Teléfono", "País", "Viajes", "Destinos", "Último viaje", "Marketing"]}
        rows={filtered}
        getKey={(c) => c.email}
        getDate={(c) => c.ultimo}
        noun={{ singular: "cliente", plural: "clientes" }}
        loading={loading}
        emptyMessage={dates.error ? "Corrige el rango de fechas para ver los clientes." : "No hay clientes registrados en el rango de fechas seleccionado."}
        renderCells={(c) => (
          <>
            <td style={{ padding: "12px 16px" }}>
              <div style={{ fontWeight: 600, color: "#064E3B" }}>{c.nombre || "—"}</div>
              <div style={{ fontSize: 12, color: "#5a7566" }}>{c.email}</div>
            </td>
            <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14, whiteSpace: "nowrap" }}>{c.telefono || "—"}</td>
            <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{c.pais || "—"}</td>
            <td style={{ padding: "12px 16px", fontWeight: 700, color: "#064E3B", textAlign: "center" }}>{c.viajes}</td>
            <td style={{ padding: "12px 16px" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, maxWidth: 260 }}>
                {c.destinos.map((d) => (
                  <span key={d} style={{ padding: "2px 8px", borderRadius: 12, fontSize: 11, fontWeight: 600, background: "#e6f4f3", color: "#009D91" }}>{d}</span>
                ))}
              </div>
            </td>
            <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 13, whiteSpace: "nowrap" }}>{fecha(c.ultimo)}</td>
            <td style={{ padding: "12px 16px" }}>
              <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: c.marketing ? "#dcfce7" : "#f3f1eb", color: c.marketing ? "#15803d" : "#5a7566" }}>
                {c.marketing ? "Sí" : "No"}
              </span>
            </td>
          </>
        )}
      />
    </div>
  );
}
