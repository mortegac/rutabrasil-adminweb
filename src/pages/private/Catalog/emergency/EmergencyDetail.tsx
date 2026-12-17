import { Phone } from "lucide-react";
import type { EmergencyContact } from "../../../../types/schema";
import { Field, Header, LocationBlock, Verified, ext, linkCss } from "../detail/detailShared";
import { EMERGENCY_TIPO_BADGE, EMERGENCY_TIPO_LABEL, SIN_ZONA_LABEL, parseSources, telHref } from "./emergencyShared";

/** Detalle completo de un contacto de emergencia. */
export default function EmergencyDetail({ item: e, destinoNombre }: { item: EmergencyContact; destinoNombre?: string | null }) {
  const fuentes = parseSources(e.fuentesJson);
  const b = e.tipo ? EMERGENCY_TIPO_BADGE[e.tipo] : null;
  return (
    <div>
      <Header nombre={e.nombre} badge={b && e.tipo ? { text: EMERGENCY_TIPO_LABEL[e.tipo] ?? e.tipo, ...b } : null} sub={[e.zona?.trim() || SIN_ZONA_LABEL, destinoNombre].filter(Boolean).join(" · ")} />
      <Field title="Tipo">{e.tipo ? EMERGENCY_TIPO_LABEL[e.tipo] ?? e.tipo : "—"}</Field>
      <Field title="Destino">{destinoNombre || "—"}</Field>
      <Field title="Zona">{e.zona?.trim() || SIN_ZONA_LABEL}</Field>
      <Field title="Teléfono">
        {e.telefono
          ? <a href={telHref(e.telefono)} style={{ ...linkCss, display: "inline-flex", alignItems: "center", gap: 6 }}><Phone size={14} strokeWidth={2} /> {e.telefono}</a>
          : <span style={{ color: "#5a7566" }}>Sin teléfono registrado</span>}
      </Field>
      {e.direccion && <Field title="Dirección">{e.direccion}</Field>}
      {e.detalle && <Field title="Detalle"><span style={{ whiteSpace: "pre-line" }}>{e.detalle}</span></Field>}
      <LocationBlock geo={{ lat: e.lat, lon: e.lon, direccion: e.direccion, nombre: e.nombre, ciudad: destinoNombre }} />
      {fuentes.length > 0 && (
        <Field title="Fuentes">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 12 }}>
            {fuentes.map((u) => <a key={u} href={u} {...ext} style={linkCss}>{new URL(u).hostname} ↗</a>)}
          </div>
        </Field>
      )}
      <Verified value={e.verificadoEn} />
    </div>
  );
}
