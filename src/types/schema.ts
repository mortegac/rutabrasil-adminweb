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
