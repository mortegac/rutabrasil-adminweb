import { useMemo, useState } from "react";
import { defaultDateRange, toIsoRange, validateDateRange, type IsoRange } from "../lib/dateRange";

export interface DateRangeState {
  desde: string;
  hasta: string;
  setDesde: (v: string) => void;
  setHasta: (v: string) => void;
  /** Mensaje de validación; null si el rango es válido. */
  error: string | null;
  /** Rango ISO listo para consultar; null si es inválido. */
  range: IsoRange | null;
}

/** Estado DESDE/HASTA con rango por defecto (hoy-1 mes → hoy+1 día) y validación. */
export function useDateRange(): DateRangeState {
  const [initial] = useState(() => defaultDateRange());
  const [desde, setDesde] = useState(initial.desde);
  const [hasta, setHasta] = useState(initial.hasta);
  const error = validateDateRange(desde, hasta);
  const range = useMemo(() => (error ? null : toIsoRange(desde, hasta)), [error, desde, hasta]);
  return { desde, hasta, setDesde, setHasta, error, range };
}
