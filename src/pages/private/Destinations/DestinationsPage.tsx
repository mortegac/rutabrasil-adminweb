import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import type { Destination } from "../../../types/schema";
import { PATHS } from "../../../router/paths";
import { Plus, Edit2, Trash2 } from "lucide-react";

const LIST_DESTINATIONS = `
  query ListDestinations {
    listDestinations {
      items {
        id slug nombre estado estadoSigla macroregion nivelPrecios diasIdeales createdAt
      }
    }
  }
`;

const DELETE_DESTINATION = `
  mutation DeleteDestination($input: DeleteDestinationInput!) {
    deleteDestination(input: $input) { id }
  }
`;

export default function DestinationsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await (client as any).graphql({ query: LIST_DESTINATIONS });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setItems((res as any).data?.listDestinations?.items ?? []);
    } catch {
      toast.error("Error cargando destinos");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar este destino?")) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: DELETE_DESTINATION, variables: { input: { id } } });
      setItems(prev => prev.filter(d => d.id !== id));
      toast.success("Destino eliminado");
    } catch {
      toast.error("Error eliminando destino");
    }
  }

  useEffect(() => { void load(); }, []);

  const MACRO_LABELS: Record<string, string> = {
    NORDESTE: "Nordeste", SUDESTE: "Sudeste", SUL: "Sul",
    NORTE: "Norte", CENTRO_OESTE: "Centro-Oeste",
  };

  const PRECIO_BADGE: Record<string, string> = {
    BARATO: "#009D91", MEDIO: "#FFC928", CARO: "#064E3B",
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Destinos</h1>
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>{items.length} destinos registrados</p>
        </div>
        <button
          onClick={() => navigate(`${PATHS.DESTINATIONS}/nuevo`)}
          style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "10px 18px", background: "#FFC928", color: "#064E3B",
            border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14,
          }}
        >
          <Plus size={16} /> Nuevo destino
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>Cargando...</div>
      ) : (
        <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#F2E5C8" }}>
                {["Nombre", "Estado", "Región", "Nivel", "Días", "Acciones"].map(h => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={6} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>No hay destinos. ¡Crea el primero!</td></tr>
              ) : items.map((d, i) => (
                <tr key={d.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                  <td style={{ padding: "12px 16px", fontWeight: 600, color: "#064E3B" }}>{d.nombre}</td>
                  <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{d.estadoSigla}</td>
                  <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{d.macroregion ? (MACRO_LABELS[d.macroregion] ?? d.macroregion) : "—"}</td>
                  <td style={{ padding: "12px 16px" }}>
                    {d.nivelPrecios && (
                      <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: PRECIO_BADGE[d.nivelPrecios] ?? "#ddd", color: d.nivelPrecios === "MEDIO" ? "#064E3B" : "white" }}>
                        {d.nivelPrecios}
                      </span>
                    )}
                  </td>
                  <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{d.diasIdeales ?? "—"}</td>
                  <td style={{ padding: "12px 16px" }}>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={() => navigate(`${PATHS.DESTINATIONS}/${d.id}`)} style={{ padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B" }}><Edit2 size={14} /></button>
                      <button onClick={() => void handleDelete(d.id)} style={{ padding: "6px 10px", background: "#fee2e2", border: "none", borderRadius: 6, cursor: "pointer", color: "#dc2626" }}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
