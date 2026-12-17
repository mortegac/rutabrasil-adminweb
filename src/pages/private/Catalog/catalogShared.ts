// Estilos y badges compartidos por las páginas del catálogo turístico

export const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "9px 12px",
  border: "1px solid #e8e4da",
  borderRadius: 8,
  fontSize: 14,
  color: "#18372e",
  background: "white",
  fontFamily: "inherit",
  outline: "none",
  boxSizing: "border-box",
};

export const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 12,
  fontWeight: 700,
  color: "#064E3B",
  textTransform: "uppercase",
  letterSpacing: "0.05em",
  marginBottom: 4,
};

export const selectStyle: React.CSSProperties = {
  border: "1px solid #e8e4da",
  borderRadius: 6,
  padding: "5px 10px",
  fontSize: 13,
  color: "#18372e",
  background: "white",
  fontFamily: "inherit",
  cursor: "pointer",
};

export const fieldRow: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 16,
  marginBottom: 16,
};

export const TIPO_PLACE_BADGE: Record<string, { bg: string; color: string }> = {
  PLAYA:     { bg: "#e6f4f3", color: "#009D91" },
  SECTOR:    { bg: "#F2E5C8", color: "#064E3B" },
  MUSEO:     { bg: "#ede9fe", color: "#6d28d9" },
  ATRACCION: { bg: "#FFC928", color: "#064E3B" },
  PARQUE:    { bg: "#dcfce7", color: "#15803d" },
};

export const TIPO_ACTIVITY_BADGE: Record<string, { bg: string; color: string }> = {
  ENTRADA:     { bg: "#F2E5C8", color: "#064E3B" },
  TOUR:        { bg: "#e6f4f3", color: "#009D91" },
  AVENTURA:    { bg: "#ffedd5", color: "#c2410c" },
  GASTRONOMIA: { bg: "#fee2e2", color: "#b91c1c" },
  EVENTO:      { bg: "#ede9fe", color: "#6d28d9" },
};

export const TEMPORADA_BADGE: Record<string, { bg: string; color: string }> = {
  BAJA: { bg: "#e6f4f3", color: "#009D91" },
  ALTA: { bg: "#FFC928", color: "#064E3B" },
};

export function brl(v: number | null | undefined): string {
  if (v == null) return "—";
  return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Campos nuevos del backend, verificados por introspección en el esquema desplegado.
export const PLACE_EXTRA_FIELDS = "direccion ciudad sitioWeb telefonosJson redesJson imagenesJson fuentesJson verificadoEn";
export const ACTIVITY_EXTRA_FIELDS = "sitioWeb reservaUrl horario fuentesJson verificadoEn";
