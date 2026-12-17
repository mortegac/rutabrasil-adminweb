import type { Activity, Place, PriceEntry } from "../../../../types/schema";
import { TEMPORADA_BADGE, brl } from "../catalogShared";
import { Field, Header, LocationBlock, TEMPORADA_LABEL, pill } from "./detailShared";

const NINGUNO = (v?: string | null) => !v || v.trim().toLowerCase() === "ninguno";

/** Detalle de un registro de precio con su actividad y lugar padres (y el mapa del lugar). */
export default function PriceDetail({ price: p, activity, place, destinoNombre }: { price: PriceEntry; activity?: Activity | null; place?: Place | null; destinoNombre?: string | null }) {
  const tb = p.temporada ? TEMPORADA_BADGE[p.temporada] : null;
  const hoy = new Date().toISOString().slice(0, 10);
  const vencido = !!p.fechaFin && String(p.fechaFin) < hoy;
  const ciudad = place?.ciudad || destinoNombre || null;
  return (
    <div>
      <Header nombre={activity?.nombre ?? "Precio"} badge={tb && p.temporada ? { text: TEMPORADA_LABEL[p.temporada] ?? p.temporada, ...tb } : null}
        sub={[place?.nombre, place?.zona, ciudad].filter(Boolean).join(" · ")} />
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, margin: "4px 0 8px" }}>
        <span style={{ fontSize: 26, fontWeight: 700, color: "#064E3B" }}>{p.precioBRL === 0 ? "GRATIS" : brl(p.precioBRL)}</span>
        {p.precioReducidoBRL != null && p.precioReducidoBRL > 0 && <span style={{ fontSize: 13, color: "#5a7566" }}>reducido {brl(p.precioReducidoBRL)}</span>}
      </div>
      <Field title="Vigencia">
        <span style={{ fontFamily: "monospace", fontSize: 13 }}>{p.fechaInicio}{p.fechaFin ? ` → ${p.fechaFin}` : " → sin término"}</span>{" "}
        <span style={vencido ? pill("#fee2e2", "#dc2626") : pill("#dcfce7", "#15803d")}>{vencido ? "Vencido" : "Vigente"}</span>
      </Field>
      {!NINGUNO(p.diasGratis) && <Field title="Días gratis o rebajados">{p.diasGratis}</Field>}
      {!NINGUNO(p.descuentos) && <Field title="Descuentos">{p.descuentos}</Field>}
      {p.notas && <Field title="Notas">{p.notas}</Field>}
      {activity?.descripcion && <Field title="Actividad">{activity.descripcion}</Field>}
      {place && <LocationBlock title={`Ubicación · ${place.nombre}`} geo={{ lat: place.lat, lon: place.lon, direccion: place.direccion, nombre: place.nombre, ciudad }} />}
    </div>
  );
}
