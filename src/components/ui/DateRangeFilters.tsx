import type { ReactNode } from "react";
import type { DateRangeState } from "../../hooks/useDateRange";
import { filterControlStyle as dateS, filterLabelStyle as labelS } from "./filterStyles";

const invalidS: React.CSSProperties = { borderColor: "#dc2626" };

/** Barra de filtros: DESDE / HASTA y, a continuación, los filtros propios de cada página. */
export default function DateRangeFilters({ range, children }: { range: DateRangeState; children?: ReactNode }) {
  const { desde, hasta, setDesde, setHasta, error } = range;
  const invalid = error !== null;
  return (
    <div style={{ background: "white", border: "1px solid #e8e4da", borderRadius: 16, padding: 16, marginBottom: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 16 }}>
        <div>
          <label htmlFor="filtro-desde" style={labelS}>Desde</label>
          <input id="filtro-desde" type="date" value={desde} max={hasta || undefined} aria-invalid={invalid}
            onChange={(e) => setDesde(e.target.value)} style={{ ...dateS, ...(invalid ? invalidS : null) }} />
        </div>
        <div>
          <label htmlFor="filtro-hasta" style={labelS}>Hasta</label>
          <input id="filtro-hasta" type="date" value={hasta} min={desde || undefined} aria-invalid={invalid}
            onChange={(e) => setHasta(e.target.value)} style={{ ...dateS, ...(invalid ? invalidS : null) }} />
        </div>
        {children}
      </div>
      {error && <p role="alert" style={{ margin: "10px 0 0", fontSize: 13, color: "#dc2626" }}>{error}</p>}
    </div>
  );
}
