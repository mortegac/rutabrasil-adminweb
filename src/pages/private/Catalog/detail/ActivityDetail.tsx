import type { Activity, Place } from "../../../../types/schema";
import { TIPO_ACTIVITY_BADGE } from "../catalogShared";
import { ACTIVITY_TIPO_LABEL, Field, Header, Links, LocationBlock, Sources, Verified } from "./detailShared";

/** Detalle completo de una actividad; el mapa y la zona vienen del lugar padre. */
export default function ActivityDetail({ activity: a, place, destinoNombre }: { activity: Activity; place?: Place | null; destinoNombre?: string | null }) {
  const b = a.tipo ? TIPO_ACTIVITY_BADGE[a.tipo] : null;
  const ciudad = place?.ciudad || destinoNombre || null;
  return (
    <div>
      <Header nombre={a.nombre} badge={b && a.tipo ? { text: ACTIVITY_TIPO_LABEL[a.tipo] ?? a.tipo, ...b } : null} sub={[place?.nombre, place?.zona, ciudad].filter(Boolean).join(" · ")} />
      {a.descripcion && <Field title="Descripción">{a.descripcion}</Field>}
      {place?.direccion && <Field title="Dirección">{place.direccion}</Field>}
      {place && <LocationBlock title={`Ubicación · ${place.nombre}`} geo={{ lat: place.lat, lon: place.lon, direccion: place.direccion, nombre: place.nombre, ciudad }} />}
      {a.duracion && <Field title="Duración">{a.duracion}</Field>}
      {a.horario && <Field title="Horario"><span style={{ whiteSpace: "pre-line" }}>{a.horario}</span></Field>}
      <Links links={[{ label: "Sitio web", url: a.sitioWeb }, { label: "Reserva online", url: a.reservaUrl }]} />
      {a.notas && <Field title="Notas">{a.notas}</Field>}
      <Sources json={a.fuentesJson} />
      <Verified value={a.verificadoEn} />
    </div>
  );
}
