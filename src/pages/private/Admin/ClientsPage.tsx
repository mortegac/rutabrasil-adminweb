import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import SearchBar from "../../../components/ui/SearchBar";

// Clientes: personas que completaron su perfil en el planner público.
// Derivado de PlannerTrip (un cliente = un email), solo lectura.

const LIST_TRIPS = `
  query ClientTrips {
    listPlannerTrips(limit: 1000) {
      items { id nombre email prefijo telefono paisOrigen destino createdAt consent marketing }
    }
  }
`;

interface TripLite {
  id: string;
  nombre?: string | null;
  email?: string | null;
  prefijo?: string | null;
  telefono?: string | null;
  paisOrigen?: string | null;
  destino: string;
  createdAt: string;
  marketing?: boolean | null;
}

interface Cliente {
  email: string;
  nombre: string;
  telefono: string;
  pais: string;
  viajes: number;
  destinos: string[];
  ultimo: string;
  marketing: boolean;
}

export default function ClientsPage() {
  const [trips, setTrips] = useState<TripLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const res = await (client as any).graphql({ query: LIST_TRIPS });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        setTrips((res as any).data?.listPlannerTrips?.items ?? []);
      } catch {
        toast.error("Error cargando clientes");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const clientes = useMemo<Cliente[]>(() => {
    const map = new Map<string, Cliente>();
    for (const t of trips) {
      const email = (t.email ?? "").trim().toLowerCase();
      if (!email) continue; // viajes anónimos no son clientes
      const prev = map.get(email);
      const telefono = t.telefono ? `${t.prefijo ?? ""} ${t.telefono}`.trim() : "";
      if (!prev) {
        map.set(email, {
          email,
          nombre: t.nombre ?? "",
          telefono,
          pais: t.paisOrigen ?? "",
          viajes: 1,
          destinos: [t.destino],
          ultimo: t.createdAt,
          marketing: !!t.marketing,
        });
      } else {
        prev.viajes += 1;
        if (!prev.destinos.includes(t.destino)) prev.destinos.push(t.destino);
        if (t.createdAt > prev.ultimo) {
          prev.ultimo = t.createdAt;
          if (t.nombre) prev.nombre = t.nombre;
          if (telefono) prev.telefono = telefono;
          if (t.paisOrigen) prev.pais = t.paisOrigen;
        }
        prev.marketing = prev.marketing || !!t.marketing;
      }
    }
    return [...map.values()].sort((a, b) => b.ultimo.localeCompare(a.ultimo));
  }, [trips]);

  const filtered = clientes.filter((c) => {
    const q = search.toLowerCase();
    return !q || c.email.includes(q) || c.nombre.toLowerCase().includes(q) || c.pais.toLowerCase().includes(q);
  });

  const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Clientes</h1>
        <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>
          {clientes.length} clientes registrados desde el planner · {trips.length} viajes totales
        </p>
      </div>

      <SearchBar value={search} onChange={setSearch} placeholder="Buscar por nombre, email o país..." />

      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>Cargando...</div>
      ) : (
        <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#F2E5C8" }}>
                {["Cliente", "Teléfono", "País", "Viajes", "Destinos", "Último viaje", "Marketing"].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>Sin clientes registrados todavía</td></tr>
              ) : filtered.map((c, i) => (
                <tr key={c.email} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                  <td style={{ padding: "12px 16px" }}>
                    <div style={{ fontWeight: 600, color: "#064E3B" }}>{c.nombre || "—"}</div>
                    <div style={{ fontSize: 12, color: "#5a7566" }}>{c.email}</div>
                  </td>
                  <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14, whiteSpace: "nowrap" }}>{c.telefono || "—"}</td>
                  <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{c.pais || "—"}</td>
                  <td style={{ padding: "12px 16px", fontWeight: 700, color: "#064E3B", textAlign: "center" }}>{c.viajes}</td>
                  <td style={{ padding: "12px 16px" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, maxWidth: 260 }}>
                      {c.destinos.map((d) => (
                        <span key={d} style={{ padding: "2px 8px", borderRadius: 12, fontSize: 11, fontWeight: 600, background: "#e6f4f3", color: "#009D91" }}>{d}</span>
                      ))}
                    </div>
                  </td>
                  <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 13, whiteSpace: "nowrap" }}>{fecha(c.ultimo)}</td>
                  <td style={{ padding: "12px 16px" }}>
                    <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: c.marketing ? "#dcfce7" : "#f3f1eb", color: c.marketing ? "#15803d" : "#5a7566" }}>
                      {c.marketing ? "Sí" : "No"}
                    </span>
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
