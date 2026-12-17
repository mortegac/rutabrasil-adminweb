import { client } from "../../../lib/amplify-client";
import type { Business, BusinessTipo, EstadoAlta, Partner, PartnerCommission } from "../../../types/schema";

export interface Destino { id: string; slug: string; nombre: string }
export interface Venue {
  id: string; destinoId: string; nombre: string; tipo: string; direccion?: string | null;
  sitioWeb?: string | null; telefonosJson?: unknown; redesJson?: unknown;
}
export interface Tour { id: string; placeId: string; nombre: string; tipo?: string | null }
export interface PlaceRef { id: string; destinoId: string; nombre: string }
export interface ProviderRef { id: string; nombre: string }

export interface PartnersData {
  partners: Partner[];
  businesses: Business[];
  commissions: PartnerCommission[];
  destinos: Destino[];
  venues: Venue[];
  tours: Tour[];
  places: PlaceRef[];
  providers: ProviderRef[];
}

async function gql<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const res = await (client as any).graphql({ query, variables });
  return res.data as T;
}

/** Recorre todas las páginas de una lista siguiendo nextToken. */
async function listAll<T>(name: string, fields: string): Promise<T[]> {
  const query = `query List($nextToken: String) { ${name}(limit: 1000, nextToken: $nextToken) { items { ${fields} } nextToken } }`;
  let items: T[] = [];
  let nextToken: string | null = null;
  do {
    const data: Record<string, { items: T[]; nextToken: string | null }> = await gql(query, { nextToken });
    items = [...items, ...data[name].items];
    nextToken = data[name].nextToken;
  } while (nextToken);
  return items;
}

const byName = <T extends { nombre: string }>(list: T[]) => [...list].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
const newest = <T extends { createdAt: string }>(list: T[]) => [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export async function loadPartnersData(): Promise<PartnersData> {
  const [partners, businesses, commissions, destinos, venues, activities, places, providers] = await Promise.all([
    listAll<Partner>("listPartners", "id nombre email telefono pais tipoPerfil redes audiencia mensaje estado validado creadoPorSistema consentAt policyVersion notas createdAt"),
    listAll<Business>("listBusinesses", "id nombre contacto email telefono tipo destinoSlug direccion sitioWeb redes mensaje plan estado validado consentAt policyVersion notas foodVenueId activityId serviceProviderId createdAt"),
    listAll<PartnerCommission>("listPartnerCommissions", "id importeMinor moneda estado"),
    listAll<Destino>("listDestinations", "id slug nombre"),
    listAll<Venue>("listFoodVenues", "id destinoId nombre tipo direccion sitioWeb telefonosJson redesJson"),
    listAll<Tour>("listActivities", "id placeId nombre tipo"),
    listAll<PlaceRef>("listPlaces", "id destinoId nombre"),
    listAll<ProviderRef>("listServiceProviders", "id nombre"),
  ]);
  return {
    partners: newest(partners),
    businesses: newest(businesses),
    commissions,
    destinos: byName(destinos),
    venues: byName(venues),
    tours: byName(activities.filter((a) => a.tipo === "TOUR" || a.tipo === "AVENTURA")),
    places,
    providers: byName(providers),
  };
}

export async function updateRecord(model: "Partner" | "Business", input: Record<string, unknown>): Promise<void> {
  await gql(`mutation M($input: Update${model}Input!) { update${model}(input: $input) { id } }`, { input });
}

export async function createBusiness(input: Record<string, unknown>): Promise<string> {
  // Los campos vacíos se omiten: DynamoDB rechaza null en claves de índice.
  const clean = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== null && v !== undefined && v !== ""));
  const data = await gql<{ createBusiness: { id: string } }>(
    "mutation M($input: CreateBusinessInput!) { createBusiness(input: $input) { id } }",
    { input: clean },
  );
  return data.createBusiness.id;
}

export const ESTADOS: EstadoAlta[] = ["PENDIENTE", "EN_VERIFICACION", "ACTIVO", "RECHAZADO", "SUSPENDIDO"];
export const ESTADO_LABEL: Record<EstadoAlta, string> = {
  PENDIENTE: "Pendiente", EN_VERIFICACION: "En verificación", ACTIVO: "Activo", RECHAZADO: "Rechazado", SUSPENDIDO: "Suspendido",
};
export const ESTADO_BADGE: Record<EstadoAlta, { bg: string; color: string }> = {
  PENDIENTE: { bg: "#fef3c7", color: "#92400e" },
  EN_VERIFICACION: { bg: "#e6f4f3", color: "#009D91" },
  ACTIVO: { bg: "#dcfce7", color: "#15803d" },
  RECHAZADO: { bg: "#fee2e2", color: "#b91c1c" },
  SUSPENDIDO: { bg: "#e8e4da", color: "#18372e" },
};
/** Las filas antiguas sin valor se tratan como alta del sistema. */
export const origenOf = (r: { creadoPorSistema?: boolean | null }): "SISTEMA" | "MANUAL" => (r.creadoPorSistema === false ? "MANUAL" : "SISTEMA");
export const ORIGEN_LABEL = { SISTEMA: "Sistema", MANUAL: "Manual" } as const;
export const estadoOf = (r: { estado?: EstadoAlta | null }): EstadoAlta => r.estado ?? "PENDIENTE";

export const BUSINESS_TIPOS: BusinessTipo[] = ["ALOJAMIENTO", "RESTAURANTE", "OPERADOR", "TRANSPORTE", "SERVICIO"];
export const BUSINESS_TIPO_LABEL: Record<string, string> = {
  ALOJAMIENTO: "Alojamiento", RESTAURANTE: "Restaurante", OPERADOR: "Operador", TRANSPORTE: "Transporte", SERVICIO: "Servicio",
};

export const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
export const fecha = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("es") : "—");

export function destinoName(destinos: Destino[], slug: string | null | undefined): string {
  if (!slug) return "Sin ciudad";
  return destinos.find((d) => d.slug === slug)?.nombre ?? slug;
}

/** Los importes llegan en unidades menores de su moneda. */
export function formatMinor(minor: number, moneda: string): string {
  try {
    const f = new Intl.NumberFormat("es", { style: "currency", currency: moneda });
    return f.format(minor / 10 ** (f.resolvedOptions().maximumFractionDigits ?? 2));
  } catch {
    return `${moneda} ${minor} (unidades menores)`;
  }
}

export const th: React.CSSProperties = { padding: "10px 12px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: ".05em" };
export const td: React.CSSProperties = { padding: "10px 12px", fontSize: 13, color: "#18372e" };
export const actionButton: React.CSSProperties = { padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B", fontWeight: 600, fontSize: 12, fontFamily: "inherit" };
