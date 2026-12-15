import StatCards from "../../../components/ui/StatCards";
import { countBy } from "../../../lib/dateRange";
import { EstadoBadge, Table } from "./ui";
import {
  BUSINESS_TIPO_LABEL, ESTADOS, ESTADO_LABEL, destinoName, estadoOf, fecha, formatMinor, type PartnersData,
} from "./partnersShared";

const h2: React.CSSProperties = { margin: "24px 0 10px", fontSize: 16, fontWeight: 700, color: "#064E3B" };
const countRows = (values: string[]) => countBy(values, (v) => v).map(({ name, count }) => ({ key: name, cells: [name, count] }));

export default function DashboardTab({ data }: { data: PartnersData }) {
  const { partners, businesses, commissions, destinos, venues, tours } = data;

  const coverage = (ids: string[], key: "foodVenueId" | "activityId") => {
    const known = new Set(ids);
    const linked = businesses.filter((b) => known.has(b[key] ?? ""));
    const total = new Set(linked.map((b) => b[key])).size;
    const activos = new Set(linked.filter((b) => estadoOf(b) === "ACTIVO").map((b) => b[key])).size;
    return { value: `${total} de ${ids.length}`, detail: `${activos} con negocio activo` };
  };

  const recent = [
    ...partners.map((p) => ({ ...p, clase: "Partner" })),
    ...businesses.map((b) => ({ ...b, clase: "Negocio" })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10);

  const monedas = [...new Set(commissions.map((c) => c.moneda))].sort();
  const suma = (moneda: string, estado: string) =>
    commissions.filter((c) => c.moneda === moneda && (c.estado ?? "PENDIENTE") === estado).reduce((s, c) => s + c.importeMinor, 0);

  return (
    <div>
      <StatCards cards={[
        { label: "Partners", value: partners.length, detail: `${partners.filter((p) => p.validado).length} validados` },
        { label: "Negocios", value: businesses.length, detail: `${businesses.filter((b) => b.validado).length} validados` },
        { label: "Gastronomía vinculada", ...coverage(venues.map((v) => v.id), "foodVenueId") },
        { label: "Tours vinculados", ...coverage(tours.map((t) => t.id), "activityId") },
      ]} />

      <h2 style={h2}>Altas por estado</h2>
      <Table head={["Estado", "Partners", "Negocios"]} empty="" rows={ESTADOS.map((e) => ({
        key: e,
        cells: [ESTADO_LABEL[e], partners.filter((p) => estadoOf(p) === e).length, businesses.filter((b) => estadoOf(b) === e).length],
      }))} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
        <div>
          <h2 style={h2}>Negocios por tipo</h2>
          <Table head={["Tipo", "Cantidad"]} empty="Aún no hay negocios." rows={countRows(businesses.map((b) => BUSINESS_TIPO_LABEL[b.tipo] ?? b.tipo))} />
        </div>
        <div>
          <h2 style={h2}>Negocios por ciudad</h2>
          <Table head={["Ciudad", "Cantidad"]} empty="Aún no hay negocios." rows={countRows(businesses.map((b) => destinoName(destinos, b.destinoSlug)))} />
        </div>
      </div>

      <h2 style={h2}>Solicitudes recientes</h2>
      <Table head={["Fecha", "Nombre", "Clase", "Estado"]} empty="Aún no hay solicitudes." rows={recent.map((r) => ({
        key: r.id,
        cells: [fecha(r.createdAt), r.nombre, r.clase, <EstadoBadge record={r} />],
      }))} />

      <h2 style={h2}>Comisiones por moneda</h2>
      <Table head={["Moneda", "Pendiente", "Aprobado", "Pagado", "Revertido"]} empty="Todavía no se ha registrado ninguna comisión." rows={monedas.map((m) => ({
        key: m,
        cells: [m, ...["PENDIENTE", "APROBADO", "PAGADO", "REVERTIDO"].map((e) => formatMinor(suma(m, e), m))],
      }))} />
    </div>
  );
}
