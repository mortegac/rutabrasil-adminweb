// Tipos, etiquetas y helpers del catálogo de emergencias por destino y zona.
import type { EmergencyContact, EmergencyTipo } from "../../../../types/schema";
import { safeUrl } from "../food/foodShared";

export const EMERGENCY_TIPOS: EmergencyTipo[] = ["TELEFONO", "HOSPITAL", "POLICIA", "BOMBEROS", "CONSULADO", "OTRO"];

export const EMERGENCY_TIPO_LABEL: Record<string, string> = {
  TELEFONO: "Teléfono", HOSPITAL: "Hospital", POLICIA: "Policía", BOMBEROS: "Bomberos", CONSULADO: "Consulado", OTRO: "Otro",
};

export const EMERGENCY_TIPO_BADGE: Record<string, { bg: string; color: string }> = {
  TELEFONO: { bg: "#e6f4f3", color: "#009D91" },
  HOSPITAL: { bg: "#fee2e2", color: "#b91c1c" },
  POLICIA: { bg: "#e0e7ff", color: "#3730a3" },
  BOMBEROS: { bg: "#ffedd5", color: "#c2410c" },
  CONSULADO: { bg: "#F2E5C8", color: "#064E3B" },
  OTRO: { bg: "#e8e4da", color: "#18372e" },
};

export const SIN_ZONA_LABEL = "Todo el destino";

export const Q_EMERGENCY = /* GraphQL */ `
  query ListEmergencyContacts($nextToken: String) {
    listEmergencyContacts(limit: 1000, nextToken: $nextToken) {
      items { id destinoId zona tipo nombre telefono direccion detalle lat lon fuentesJson verificadoEn }
      nextToken
    }
  }
`;

export const CREATE_EMERGENCY = `
  mutation CreateEmergencyContact($input: CreateEmergencyContactInput!) { createEmergencyContact(input: $input) { id } }
`;
export const UPDATE_EMERGENCY = `
  mutation UpdateEmergencyContact($input: UpdateEmergencyContactInput!) { updateEmergencyContact(input: $input) { id } }
`;
export const DELETE_EMERGENCY = `
  mutation DeleteEmergencyContact($input: DeleteEmergencyContactInput!) { deleteEmergencyContact(input: $input) { id } }
`;

/** Parsea fuentesJson tolerando doble codificación (AWSJSON que contiene un string JSON). */
export function parseSources(v: unknown): string[] {
  let cur: unknown = v;
  for (let i = 0; i < 3 && typeof cur === "string"; i++) {
    try { cur = JSON.parse(cur); } catch { return []; }
  }
  return Array.isArray(cur) ? cur.flatMap((x) => { const u = safeUrl(x); return u ? [u] : []; }) : [];
}

export function telHref(t: string): string {
  return `tel:${t.replace(/[^\d+]/g, "")}`;
}

export const zonaOf = (e: EmergencyContact): string => e.zona?.trim() ?? "";
export const sortEs = (a: string, b: string) => a.localeCompare(b, "es");

// ─── Formulario ─────────────────────────────────────────────────────────────

export interface EmergencyForm {
  id: string; destinoId: string; zona: string; tipo: EmergencyTipo | ""; nombre: string; telefono: string;
  direccion: string; detalle: string; lat: string; lon: string; fuentes: string; verificadoEn: string;
}

export const emptyEmergencyForm = (destinoId = ""): EmergencyForm => ({
  id: "", destinoId, zona: "", tipo: "", nombre: "", telefono: "", direccion: "", detalle: "", lat: "", lon: "", fuentes: "", verificadoEn: "",
});

export function emergencyToForm(e: EmergencyContact): EmergencyForm {
  return {
    id: e.id, destinoId: e.destinoId, zona: e.zona ?? "", tipo: e.tipo ?? "", nombre: e.nombre ?? "", telefono: e.telefono ?? "",
    direccion: e.direccion ?? "", detalle: e.detalle ?? "", lat: e.lat != null ? String(e.lat) : "", lon: e.lon != null ? String(e.lon) : "",
    fuentes: parseSources(e.fuentesJson).join("\n"), verificadoEn: e.verificadoEn ? String(e.verificadoEn).slice(0, 10) : "",
  };
}

export type FormErrors = Partial<Record<keyof EmergencyForm, string>>;

/** Un mensaje por campo: qué falla y cómo corregirlo. */
export function validateEmergency(f: EmergencyForm): FormErrors {
  const err: FormErrors = {};
  if (!f.destinoId) err.destinoId = "Destino: selecciona el destino al que pertenece el contacto.";
  if (!f.nombre.trim()) err.nombre = "Nombre: escribe el nombre del contacto, por ejemplo «Hospital Municipal».";
  if (!f.tipo) err.tipo = "Tipo: elige una de las opciones de la lista.";
  if (f.tipo === "TELEFONO" && !f.telefono.trim()) err.telefono = "Teléfono: un contacto de tipo Teléfono necesita el número, por ejemplo 190.";
  else if (f.telefono.trim() && !/^[\d\s()+\-.,/]{2,40}$/.test(f.telefono.trim())) err.telefono = "Teléfono: usa solo dígitos, espacios, paréntesis y guiones, por ejemplo (88) 3669-1299.";
  const hasLat = f.lat.trim() !== "";
  const hasLon = f.lon.trim() !== "";
  if (hasLat !== hasLon) {
    const msg = "completa latitud y longitud juntas, o deja ambas vacías.";
    if (!hasLat) err.lat = `Latitud: ${msg}`; else err.lon = `Longitud: ${msg}`;
  }
  if (hasLat && (!Number.isFinite(Number(f.lat)) || Math.abs(Number(f.lat)) > 90)) err.lat = "Latitud: debe ser un número entre -90 y 90, por ejemplo -22.9711.";
  if (hasLon && (!Number.isFinite(Number(f.lon)) || Math.abs(Number(f.lon)) > 180)) err.lon = "Longitud: debe ser un número entre -180 y 180, por ejemplo -43.1822.";
  const bad = f.fuentes.split("\n").map((l) => l.trim()).filter(Boolean).filter((l) => !safeUrl(l));
  if (bad.length) err.fuentes = `Fuentes: «${bad[0]}» no es una URL válida; usa una dirección http:// o https:// por línea.`;
  if (f.verificadoEn && (!/^\d{4}-\d{2}-\d{2}$/.test(f.verificadoEn) || Number.isNaN(Date.parse(f.verificadoEn)))) err.verificadoEn = "Verificado el: usa una fecha válida con formato AAAA-MM-DD.";
  return err;
}

export function formToInput(f: EmergencyForm): Record<string, unknown> {
  const fuentes = f.fuentes.split("\n").map((l) => safeUrl(l.trim())).filter((u): u is string => !!u);
  return {
    destinoId: f.destinoId,
    zona: f.zona.trim() || null,
    tipo: f.tipo,
    nombre: f.nombre.trim(),
    telefono: f.telefono.trim() || null,
    direccion: f.direccion.trim() || null,
    detalle: f.detalle.trim() || null,
    lat: f.lat.trim() !== "" ? Number(f.lat) : null,
    lon: f.lon.trim() !== "" ? Number(f.lon) : null,
    fuentesJson: fuentes.length ? JSON.stringify(fuentes) : null,
    verificadoEn: f.verificadoEn || null,
  };
}
