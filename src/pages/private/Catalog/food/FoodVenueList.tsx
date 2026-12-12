import { useState } from "react";
import FoodVenueDetail from "./FoodVenueDetail";
import { FOOD_TIPO_BADGE, FOOD_TIPO_LABEL, type FoodVenue } from "./foodShared";

// Lista de locales dentro de un SlideOver; al elegir uno muestra su detalle.
export default function FoodVenueList({ venues }: { venues: FoodVenue[] }) {
  const [selected, setSelected] = useState<FoodVenue | null>(null);

  if (selected) {
    return (
      <div>
        <button onClick={() => setSelected(null)} style={{ background: "none", border: "none", padding: 0, marginBottom: 12, cursor: "pointer", color: "#009D91", fontWeight: 700, fontSize: 13, fontFamily: "inherit" }}>← Volver</button>
        <h3 style={{ margin: "0 0 10px", color: "#064E3B", fontSize: 17 }}>{selected.nombre}</h3>
        <FoodVenueDetail venue={selected} />
      </div>
    );
  }

  return (
    <div style={{ fontSize: 14, color: "#18372e" }}>
      <p style={{ margin: "0 0 12px", color: "#5a7566" }}>{venues.length} {venues.length === 1 ? "local" : "locales"}. Haz clic en uno para ver su detalle.</p>
      {venues.map((v) => {
        const b = FOOD_TIPO_BADGE[v.tipo];
        return (
          <button key={v.id} type="button" onClick={() => setSelected(v)} style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", borderTop: "1px solid #F2E5C8", padding: "10px 0", cursor: "pointer", fontFamily: "inherit", color: "inherit" }}>
            <span style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
              <b style={{ color: "#064E3B", fontSize: 14 }}>{v.nombre}</b>
              {b && <span style={{ padding: "2px 9px", borderRadius: 12, fontSize: 11, fontWeight: 700, background: b.bg, color: b.color }}>{FOOD_TIPO_LABEL[v.tipo]}</span>}
            </span>
            <span style={{ display: "block", fontSize: 12, color: "#5a7566", marginTop: 3 }}>
              {[v.zona, v.sector, v.cocina, v.rangoPrecio].filter(Boolean).join(" · ") || "Sin más datos"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
