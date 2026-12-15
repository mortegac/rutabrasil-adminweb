import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { usePermissions } from "../../../hooks/usePermissions";
import TransportLines from "./transport/TransportLines";
import TransportStops from "./transport/TransportStops";
import { MODO_LABEL, loadCatalog, type Catalog } from "./transport/transportLib";

// Transporte público por zona (etapa 1: Río de Janeiro). Solo se administran los datos;
// el cálculo de "cómo llegar" llegará en una etapa posterior. Solo ADMIN (permiso admin.transporte).
const TABS = [["lineas", "Líneas por zona"], ["paradas", "Paradas"], ["operadores", "Operadores"]] as const;

export default function TransportPage() {
  const { isAdmin } = usePermissions();
  const [data, setData] = useState<Catalog | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("lineas");
  const reload = useCallback(async () => {
    try { setData(await loadCatalog()); } catch { toast.error("Error cargando el transporte público"); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  const th: React.CSSProperties = { textAlign: "left", padding: "10px 14px", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.05em", color: "#064E3B", background: "#F2E5C8" };
  const td: React.CSSProperties = { padding: "10px 14px", fontSize: 13, color: "#18372e", verticalAlign: "top" };
  return (
    <div style={{ maxWidth: 1400 }}>
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Transporte público</h1>
      <p style={{ margin: "4px 0 16px", color: "#5a7566", fontSize: 14 }}>Recorridos, paradas y operadores por zona · Río de Janeiro</p>
      <div role="tablist" style={{ display: "flex", gap: 8, borderBottom: "1px solid #e8e4da" }}>
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            style={{ padding: "10px 16px", border: "none", background: "none", cursor: "pointer", fontWeight: 700, fontSize: 14, color: tab === k ? "#064E3B" : "#5a7566", borderBottom: tab === k ? "3px solid #FFC928" : "3px solid transparent" }}>
            {label}
          </button>
        ))}
      </div>
      {!data ? <p style={{ color: "#5a7566" }}>Cargando…</p> : !data.destinoId ? (
        <p style={{ color: "#b91c1c" }}>No se encontró el destino «Río de Janeiro» (slug rio-de-janeiro) en el catálogo.</p>
      ) : tab === "lineas" ? <TransportLines data={data} isAdmin={isAdmin} reload={reload} />
        : tab === "paradas" ? <TransportStops data={data} isAdmin={isAdmin} reload={reload} />
        : (
          <div style={{ background: "white", border: "1px solid #e8e4da", borderRadius: 12, overflowX: "auto", marginTop: 16 }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Operador", "Tipo", "Medio", "Tarifa", "Fuente"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {data.operators.sort((a, b) => a.nombre.localeCompare(b.nombre, "es")).map((o) => (
                  <tr key={o.id} style={{ borderTop: "1px solid #f0ece0" }}>
                    <td style={td}><b>{o.nombre}</b>{o.descripcion && <div style={{ color: "#5a7566", fontSize: 12, maxWidth: 420 }}>{o.descripcion}</div>}</td>
                    <td style={td}>{o.tipoEntidad ?? "—"}</td>
                    <td style={td}>{MODO_LABEL[o.modo ?? ""] ?? "—"}</td>
                    <td style={{ ...td, maxWidth: 260 }}>{o.tarifaTexto ?? "—"}</td>
                    <td style={td}>{o.sitioWeb && <a href={o.sitioWeb} target="_blank" rel="noopener noreferrer" style={{ color: "#009D91" }}>Sitio oficial</a>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </div>
  );
}
