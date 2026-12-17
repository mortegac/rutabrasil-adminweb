import type { Place } from "../../../../types/schema";
import { TIPO_PLACE_BADGE, brl } from "../catalogShared";
import { Field, Header, Images, Links, LocationBlock, PLACE_TIPO_LABEL, Phones, Sources, Verified, socialLinks } from "./detailShared";

/** Detalle completo de un lugar. `destinoNombre` aporta la ciudad cuando el lugar no la trae. */
export default function PlaceDetail({ place: p, destinoNombre }: { place: Place; destinoNombre?: string | null }) {
  const b = p.tipo ? TIPO_PLACE_BADGE[p.tipo] : null;
  const ciudad = p.ciudad || destinoNombre || null;
  const gratis = (p.costoAccesoBRL ?? 0) === 0;
  return (
    <div>
      <Header nombre={p.nombre} badge={b && p.tipo ? { text: PLACE_TIPO_LABEL[p.tipo] ?? p.tipo, ...b } : null} sub={[p.zona, ciudad].filter(Boolean).join(" · ")} />
      {p.descripcion && <Field title="Descripción">{p.descripcion}</Field>}
      {p.destacado && <Field title="Destacado">{p.destacado}</Field>}
      {p.direccion && <Field title="Dirección">{p.direccion}</Field>}
      <LocationBlock geo={{ lat: p.lat, lon: p.lon, direccion: p.direccion, nombre: p.nombre, ciudad }} />
      <Phones json={p.telefonosJson} />
      {p.horario && <Field title="Horario"><span style={{ whiteSpace: "pre-line" }}>{p.horario}</span></Field>}
      <Field title="Costo de acceso">{gratis ? "Gratis" : <b>{brl(p.costoAccesoBRL)}</b>}</Field>
      <Links links={[{ label: "Sitio web", url: p.sitioWeb }, ...socialLinks(p.redesJson).map((r) => ({ label: r.label, url: r.url }))]} />
      {p.notas && <Field title="Notas">{p.notas}</Field>}
      <Images json={p.imagenesJson} alt={p.nombre} />
      <Sources json={p.fuentesJson} />
      <Verified value={p.verificadoEn} />
    </div>
  );
}
