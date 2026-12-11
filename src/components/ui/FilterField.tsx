import type { ReactNode } from "react";
import { filterLabelStyle } from "./filterStyles";

/** Control de filtro con etiqueta pequeña en mayúsculas encima. */
export default function FilterField({ label, htmlFor, grow, children }: { label: string; htmlFor: string; grow?: boolean; children: ReactNode }) {
  return (
    <div style={{ flex: grow ? "1 1 220px" : undefined, minWidth: 0 }}>
      <label htmlFor={htmlFor} style={filterLabelStyle}>{label}</label>
      {children}
    </div>
  );
}
