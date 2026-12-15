import RecordPanel from "./RecordPanel";
import { BUSINESS_TIPO_LABEL, destinoName, fecha, type PartnersData } from "./partnersShared";
import type { Business } from "../../../types/schema";

interface Props { business: Business; data: PartnersData; reload: () => Promise<void>; onClose: () => void }

export default function BusinessPanel({ business, data, reload, onClose }: Props) {
  // Cada registro del catálogo se vincula a un solo negocio.
  const free = <T extends { id: string; nombre: string }>(list: T[], key: "foodVenueId" | "activityId" | "serviceProviderId") => {
    const taken = new Set(data.businesses.filter((b) => b.id !== business.id).map((b) => b[key]));
    return list.filter((x) => !taken.has(x.id));
  };
  const destinoOfPlace = new Map(data.places.map((p) => [p.id, data.destinos.find((d) => d.id === p.destinoId)?.nombre]));

  return (
    <RecordPanel
      model="Business"
      record={business}
      onSaved={reload}
      onClose={onClose}
      info={[
        ["Tipo", BUSINESS_TIPO_LABEL[business.tipo] ?? business.tipo], ["Ciudad", destinoName(data.destinos, business.destinoSlug)],
        ["Contacto", business.contacto], ["Correo", business.email], ["Teléfono", business.telefono], ["Dirección", business.direccion],
        ["Sitio web", business.sitioWeb], ["Redes", business.redes], ["Mensaje", business.mensaje], ["Plan de interés", business.plan],
        ["Fecha de registro", fecha(business.createdAt)], ["Consentimiento", fecha(business.consentAt)], ["Versión de la política", business.policyVersion],
      ]}
      links={[
        {
          key: "foodVenueId", label: "Local gastronómico", current: business.foodVenueId ?? "",
          options: free(data.venues, "foodVenueId").map((v) => ({ id: v.id, label: `${v.nombre} · ${data.destinos.find((d) => d.id === v.destinoId)?.nombre ?? "Sin destino"}` })),
        },
        {
          key: "activityId", label: "Tour o actividad de aventura", current: business.activityId ?? "",
          options: free(data.tours, "activityId").map((t) => ({ id: t.id, label: `${t.nombre} · ${destinoOfPlace.get(t.placeId) ?? "Sin destino"}` })),
        },
        {
          key: "serviceProviderId", label: "Proveedor de servicios", current: business.serviceProviderId ?? "",
          options: free(data.providers, "serviceProviderId").map((p) => ({ id: p.id, label: p.nombre })),
        },
      ]}
    />
  );
}
