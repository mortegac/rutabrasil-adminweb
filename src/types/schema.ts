export interface Organization {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Destination {
  id: string;
  slug: string;
  nombre: string;
  estado: string;
  estadoSigla: string;
  macroregion?: "NORTE" | "NORDESTE" | "CENTRO_OESTE" | "SUDESTE" | "SUL" | null;
  corredor?: string | null;
  lat?: number | null;
  lon?: number | null;
  aeropuerto?: string | null;
  diasIdeales?: number | null;
  nivelPrecios?: "BARATO" | "MEDIO" | "CARO" | null;
  estilosJson?: string | null;
  mejorEpoca?: string | null;
  resumen?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Ruta {
  id: string;
  titulo: string;
  dias: number;
  destinoSlugsJson?: string | null;
  macroregionesJson?: string | null;
  perfil?: "EXPRESS" | "CLASICA" | "EPICA" | null;
  presupuestoBaseUSD?: number | null;
  descripcion?: string | null;
  diaADiaJson?: string | null;
  tips?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface LogisticaItem {
  id: string;
  categoria: "CLIMA" | "DINERO" | "DOCUMENTACION" | "CONECTIVIDAD";
  titulo: string;
  contenido?: string | null;
  orden?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

// ─── Catálogo turístico: Destination → Place → Activity → PriceEntry ───

export type PlaceTipo = "PLAYA" | "SECTOR" | "MUSEO" | "ATRACCION" | "PARQUE";
export type ActivityTipo = "TOUR" | "AVENTURA" | "GASTRONOMIA" | "EVENTO" | "ENTRADA";
export type Temporada = "BAJA" | "ALTA";

export interface Place {
  id: string;
  destinoId: string;
  nombre: string;
  tipo?: PlaceTipo | null;
  zona?: string | null;
  lat?: number | null;
  lon?: number | null;
  descripcion?: string | null;
  destacado?: string | null;
  costoAccesoBRL?: number | null;
  horario?: string | null;
  notas?: string | null;
  orden?: number | null;
  // Campos opcionales nuevos del backend (AWSJSON llega como string)
  direccion?: string | null;
  ciudad?: string | null;
  sitioWeb?: string | null;
  telefonosJson?: unknown;
  redesJson?: unknown;
  imagenesJson?: unknown;
  fuentesJson?: unknown;
  verificadoEn?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type EmergencyTipo = "TELEFONO" | "HOSPITAL" | "POLICIA" | "BOMBEROS" | "CONSULADO" | "OTRO";

export interface EmergencyContact {
  id: string;
  destinoId: string;
  /** Vacío = aplica a todo el destino */
  zona?: string | null;
  tipo?: EmergencyTipo | null;
  nombre: string;
  telefono?: string | null;
  direccion?: string | null;
  detalle?: string | null;
  lat?: number | null;
  lon?: number | null;
  /** AWSJSON: llega como string (a veces doblemente codificado) con un arreglo de URLs */
  fuentesJson?: unknown;
  verificadoEn?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Activity {
  id: string;
  placeId: string;
  nombre: string;
  tipo?: ActivityTipo | null;
  descripcion?: string | null;
  duracion?: string | null;
  notas?: string | null;
  sitioWeb?: string | null;
  reservaUrl?: string | null;
  horario?: string | null;
  fuentesJson?: unknown;
  verificadoEn?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PriceEntry {
  id: string;
  activityId: string;
  fechaInicio: string;
  fechaFin?: string | null;
  temporada?: Temporada | null;
  precioBRL: number;
  precioReducidoBRL?: number | null;
  diasGratis?: string | null;
  descuentos?: string | null;
  notas?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Permission {
  id: string;
  key: string;
  nombre: string;
  descripcion?: string | null;
  groupsJson: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// ─── Ruta Partners y Ruta Business (solo ADMIN) ───

export type EstadoAlta = "PENDIENTE" | "EN_VERIFICACION" | "ACTIVO" | "RECHAZADO" | "SUSPENDIDO";
export type EstadoDinero = "PENDIENTE" | "APROBADO" | "PAGADO" | "REVERTIDO";
export type BusinessTipo = "ALOJAMIENTO" | "RESTAURANTE" | "OPERADOR" | "TRANSPORTE" | "SERVICIO";

export interface Partner {
  id: string;
  nombre: string;
  email: string;
  telefono?: string | null;
  pais?: string | null;
  tipoPerfil?: string | null;
  redes?: string | null;
  audiencia?: string | null;
  mensaje?: string | null;
  estado?: EstadoAlta | null;
  validado?: boolean | null;
  /** true = alta por el formulario del sistema; false = creado a mano; null (filas antiguas) = Sistema. */
  creadoPorSistema?: boolean | null;
  consentAt?: string | null;
  policyVersion?: string | null;
  notas?: string | null;
  createdAt: string;
}

export interface Business {
  id: string;
  nombre: string;
  contacto?: string | null;
  email?: string | null;
  telefono?: string | null;
  tipo: string;
  destinoSlug?: string | null;
  direccion?: string | null;
  sitioWeb?: string | null;
  redes?: string | null;
  mensaje?: string | null;
  plan?: string | null;
  estado?: EstadoAlta | null;
  validado?: boolean | null;
  consentAt?: string | null;
  policyVersion?: string | null;
  notas?: string | null;
  foodVenueId?: string | null;
  activityId?: string | null;
  serviceProviderId?: string | null;
  createdAt: string;
}

export interface PartnerCommission {
  id: string;
  importeMinor: number;
  moneda: string;
  estado?: EstadoDinero | null;
}
