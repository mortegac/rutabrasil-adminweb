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
