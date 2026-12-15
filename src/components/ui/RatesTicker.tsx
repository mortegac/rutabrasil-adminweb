import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { client } from "../../lib/amplify-client";
import { usdInClp } from "../../lib/usdRate";

// Ticker de tipos de cambio en el header: el real brasileño queda fijo
// como referencia y el resto de monedas se recorre con flechas.
// Fuente: tabla ExchangeRate (última tasa por moneda).

const LIST_RATES = `
  query ListRates {
    listExchangeRates(limit: 500) {
      items { moneda nombreMoneda pais valorPorBRL fechaActualizacion }
    }
  }
`;

interface Rate {
  moneda: string;
  nombreMoneda?: string | null;
  pais?: string | null;
  valorPorBRL: number;
  fechaActualizacion: string;
}

// Orden inicial pedido: chileno, argentino, uruguayo; luego el resto
const ORDER = ["CLP", "ARS", "UYU", "COP", "PEN", "PYG", "BOB", "MXN", "VES", "USD", "EUR"];
const VISIBLE = 3;

export default function RatesTicker() {
  const [rates, setRates] = useState<Rate[]>([]);
  const [start, setStart] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const res = await (client as any).graphql({ query: LIST_RATES });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const items: Rate[] = (res as any).data?.listExchangeRates?.items ?? [];
        // Última tasa por moneda
        const latest = new Map<string, Rate>();
        for (const r of items) {
          const prev = latest.get(r.moneda);
          if (!prev || r.fechaActualizacion > prev.fechaActualizacion) latest.set(r.moneda, r);
        }
        const sorted = [...latest.values()].sort(
          (a, b) => (ORDER.indexOf(a.moneda) + 99) - (ORDER.indexOf(b.moneda) + 99)
        );
        setRates(sorted);
      } catch { /* sin ticker si falla */ }
    })();
  }, []);

  const dollar = useMemo(() => usdInClp(rates), [rates]);

  const fecha = useMemo(() => {
    if (!rates.length) return "";
    const max = rates.reduce((m, r) => (r.fechaActualizacion > m ? r.fechaActualizacion : m), "");
    return new Date(max).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });
  }, [rates]);

  if (!rates.length) return null;

  const canPrev = start > 0;
  const canNext = start + VISIBLE < rates.length;
  const visible = rates.slice(start, start + VISIBLE);

  const fmt = (v: number) =>
    v >= 100 ? v.toLocaleString("es-CL", { maximumFractionDigits: 0 })
    : v >= 10 ? v.toFixed(1)
    : v.toFixed(2);

  const arrowStyle = (enabled: boolean): React.CSSProperties => ({
    display: "flex", alignItems: "center", justifyContent: "center",
    width: 22, height: 22, borderRadius: "50%", border: "1px solid #e8e4da",
    background: "white", cursor: enabled ? "pointer" : "default",
    color: enabled ? "#064E3B" : "#d1cdc2", padding: 0, flexShrink: 0,
  });

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
      {/* Etiqueta + fecha de última actualización en la base */}
      <div style={{ fontSize: 10, fontWeight: 700, color: "#5a7566", textTransform: "uppercase", letterSpacing: ".05em", lineHeight: 1.3, textAlign: "right" }}>
        Valores de hoy<br /><span style={{ fontWeight: 500 }}>{fecha}</span>
      </div>

      {/* Real brasileño: fijo, fuera del carrusel, para comparar */}
      <div style={{ background: "#064E3B", color: "white", borderRadius: 8, padding: "5px 12px", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap", flexShrink: 0 }}>
        1 BRL <span style={{ fontWeight: 500, opacity: 0.8 }}>· Real Brasil</span>
      </div>

      {/* Dólar en pesos chilenos: también fijo, es la referencia para Costos AWS */}
      {dollar && (
        <div title="Valor del dólar en pesos chilenos (CLP por 1 USD), calculado con las tasas del real" style={{ background: "#009D91", color: "white", borderRadius: 8, padding: "5px 12px", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap", flexShrink: 0 }}>
          1 USD <span style={{ fontWeight: 500, opacity: 0.9 }}>· {dollar.clp.toLocaleString("es-CL", { maximumFractionDigits: 0 })} CLP</span>
        </div>
      )}

      {/* Carrusel manual */}
      <button aria-label="Anterior" onClick={() => canPrev && setStart(start - 1)} style={arrowStyle(canPrev)}>
        <ChevronLeft size={14} />
      </button>
      {/* ancho fijo: VISIBLE chips de 168px + gaps — sin saltos al navegar */}
      <div style={{ display: "flex", gap: 8, width: VISIBLE * 168 + (VISIBLE - 1) * 8, flexShrink: 0 }}>
        {visible.map((r) => (
          <div key={r.moneda} title={`${r.nombreMoneda ?? r.moneda} · ${r.pais ?? ""}`}
            style={{ width: 168, boxSizing: "border-box", background: "#fffdf8", border: "1px solid #F2E5C8", borderRadius: 8, padding: "5px 10px", fontSize: 12, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            <b style={{ color: "#064E3B" }}>{fmt(r.valorPorBRL)} {r.moneda}</b>
            <span style={{ color: "#5a7566" }}> · {r.pais ?? r.moneda}</span>
          </div>
        ))}
      </div>
      <button aria-label="Siguiente" onClick={() => canNext && setStart(start + 1)} style={arrowStyle(canNext)}>
        <ChevronRight size={14} />
      </button>
    </div>
  );
}
