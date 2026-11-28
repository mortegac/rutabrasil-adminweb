import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import type { Destination } from "../../../types/schema";
import { Plus, Edit2, Trash2 } from "lucide-react";
import SlideOver from "../../../components/ui/SlideOver";
import SearchBar from "../../../components/ui/SearchBar";

// ─── GraphQL ────────────────────────────────────────────────────────────────

const LIST_DESTINATIONS = `
  query ListDestinations {
    listDestinations {
      items {
        id slug nombre estado estadoSigla macroregion corredor
        lat lon aeropuerto diasIdeales nivelPrecios estilosJson
        mejorEpoca resumen comoLlegar loQueNadieTeCuenta createdAt
      }
    }
  }
`;

const CREATE_DESTINATION = `
  mutation CreateDestination($input: CreateDestinationInput!) {
    createDestination(input: $input) { id }
  }
`;

const UPDATE_DESTINATION = `
  mutation UpdateDestination($input: UpdateDestinationInput!) {
    updateDestination(input: $input) { id }
  }
`;

const DELETE_DESTINATION = `
  mutation DeleteDestination($input: DeleteDestinationInput!) {
    deleteDestination(input: $input) { id }
  }
`;

// ─── Types ───────────────────────────────────────────────────────────────────

type Macroregion = "NORTE" | "NORDESTE" | "CENTRO_OESTE" | "SUDESTE" | "SUL";
type NivelPrecios = "BARATO" | "MEDIO" | "CARO";

const ESTILOS = [
  "NATURALEZA", "CULTURA", "GASTRONOMIA", "AVENTURA",
  "PLAYA", "CIUDAD", "ECOTURISMO", "HISTORIA", "FIESTA", "RELAX",
];

const MACRO_LABELS: Record<string, string> = {
  NORDESTE: "Nordeste", SUDESTE: "Sudeste", SUL: "Sul",
  NORTE: "Norte", CENTRO_OESTE: "Centro-Oeste",
};

const PRECIO_BADGE: Record<string, { bg: string; color: string }> = {
  BARATO: { bg: "#009D91", color: "white" },
  MEDIO:  { bg: "#FFC928", color: "#064E3B" },
  CARO:   { bg: "#064E3B", color: "white" },
};

// ─── Form state ──────────────────────────────────────────────────────────────

interface DestForm {
  id: string;
  slug: string;
  nombre: string;
  estado: string;
  estadoSigla: string;
  macroregion: Macroregion | "";
  corredor: string;
  aeropuerto: string;
  diasIdeales: string;
  nivelPrecios: NivelPrecios | "";
  estilos: string[];
  mejorEpoca: string;
  resumen: string;
  comoLlegar: string;
  loQueNadieTeCuenta: string;
  lat: string;
  lon: string;
}

function emptyForm(): DestForm {
  return {
    id: "", slug: "", nombre: "", estado: "", estadoSigla: "",
    macroregion: "", corredor: "", aeropuerto: "", diasIdeales: "",
    nivelPrecios: "", estilos: [], mejorEpoca: "", resumen: "",
    comoLlegar: "", loQueNadieTeCuenta: "", lat: "", lon: "",
  };
}

function destToForm(d: Destination): DestForm {
  let estilos: string[] = [];
  try { estilos = d.estilosJson ? JSON.parse(d.estilosJson) : []; } catch { estilos = []; }
  return {
    id: d.id,
    slug: d.slug ?? "",
    nombre: d.nombre ?? "",
    estado: d.estado ?? "",
    estadoSigla: d.estadoSigla ?? "",
    macroregion: (d.macroregion as Macroregion) ?? "",
    corredor: d.corredor ?? "",
    aeropuerto: d.aeropuerto ?? "",
    diasIdeales: d.diasIdeales != null ? String(d.diasIdeales) : "",
    nivelPrecios: (d.nivelPrecios as NivelPrecios) ?? "",
    estilos,
    mejorEpoca: d.mejorEpoca ?? "",
    resumen: d.resumen ?? "",
    comoLlegar: (d as any).comoLlegar ?? "",
    loQueNadieTeCuenta: (d as any).loQueNadieTeCuenta ?? "",
    lat: d.lat != null ? String(d.lat) : "",
    lon: d.lon != null ? String(d.lon) : "",
  };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function DestinationsPage() {
  const [items, setItems] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // SlideOver state
  const [slideOpen, setSlideOpen] = useState(false);
  const [form, setForm] = useState<DestForm>(emptyForm());
  const isEdit = !!form.id;

  // Search/filter
  const [search, setSearch] = useState("");
  const [filterMacro, setFilterMacro] = useState("");
  const [filterPrecio, setFilterPrecio] = useState("");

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

  useEffect(() => { void load(); }, []);

  function openNew() {
    setForm(emptyForm());
    setSlideOpen(true);
  }

  function openEdit(d: Destination) {
    setForm(destToForm(d));
    setSlideOpen(true);
  }

  function handleClose() {
    setSlideOpen(false);
    setForm(emptyForm());
  }

  function setField<K extends keyof DestForm>(key: K, val: DestForm[K]) {
    setForm(prev => ({ ...prev, [key]: val }));
  }

  function handleNombreChange(nombre: string) {
    setForm(prev => ({
      ...prev,
      nombre,
      slug: prev.id ? prev.slug : slugify(nombre),
    }));
  }

  function toggleEstilo(e: string) {
    setForm(prev => ({
      ...prev,
      estilos: prev.estilos.includes(e)
        ? prev.estilos.filter(x => x !== e)
        : [...prev.estilos, e],
    }));
  }

  async function handleSave() {
    if (!form.nombre.trim() || !form.slug.trim()) {
      toast.error("Nombre y slug son obligatorios");
      return;
    }
    setSaving(true);
    try {
      const input: Record<string, unknown> = {
        slug: form.slug,
        nombre: form.nombre,
        estado: form.estado,
        estadoSigla: form.estadoSigla,
        macroregion: form.macroregion || null,
        corredor: form.corredor || null,
        aeropuerto: form.aeropuerto || null,
        diasIdeales: form.diasIdeales ? Number(form.diasIdeales) : null,
        nivelPrecios: form.nivelPrecios || null,
        estilosJson: form.estilos.length ? JSON.stringify(form.estilos) : null,
        mejorEpoca: form.mejorEpoca || null,
        resumen: form.resumen || null,
        comoLlegar: form.comoLlegar || null,
        loQueNadieTeCuenta: form.loQueNadieTeCuenta || null,
        lat: form.lat ? Number(form.lat) : null,
        lon: form.lon ? Number(form.lon) : null,
      };

      if (isEdit) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: UPDATE_DESTINATION, variables: { input: { ...input, id: form.id } } });
        toast.success("Destino actualizado");
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: CREATE_DESTINATION, variables: { input } });
        toast.success("Destino creado");
      }
      handleClose();
      void load();
    } catch {
      toast.error("Error guardando destino");
    } finally {
      setSaving(false);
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

  // Filtered items
  const filtered = items.filter(d => {
    const q = search.toLowerCase();
    const matchSearch = !q || d.nombre?.toLowerCase().includes(q) || d.estadoSigla?.toLowerCase().includes(q);
    const matchMacro = !filterMacro || d.macroregion === filterMacro;
    const matchPrecio = !filterPrecio || d.nivelPrecios === filterPrecio;
    return matchSearch && matchMacro && matchPrecio;
  });

  const selectStyle: React.CSSProperties = {
    border: "1px solid #e8e4da",
    borderRadius: 6,
    padding: "5px 10px",
    fontSize: 13,
    color: "#18372e",
    background: "white",
    fontFamily: "inherit",
    cursor: "pointer",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 12,
    fontWeight: 700,
    color: "#064E3B",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    marginBottom: 4,
  };

  const inputStyle: React.CSSProperties = {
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

  const textareaStyle: React.CSSProperties = {
    ...inputStyle,
    resize: "vertical",
    minHeight: 90,
  };

  const fieldRow: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 16,
    marginBottom: 16,
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Destinos</h1>
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>{items.length} destinos registrados</p>
        </div>
        <button
          onClick={openNew}
          style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "10px 18px", background: "#FFC928", color: "#064E3B",
            border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14,
          }}
        >
          <Plus size={16} /> Nuevo destino
        </button>
      </div>

      {/* Search & filters */}
      <SearchBar value={search} onChange={setSearch} placeholder="Buscar por nombre o sigla...">
        <select value={filterMacro} onChange={e => setFilterMacro(e.target.value)} style={selectStyle}>
          <option value="">Todas las regiones</option>
          {Object.entries(MACRO_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={filterPrecio} onChange={e => setFilterPrecio(e.target.value)} style={selectStyle}>
          <option value="">Todos los precios</option>
          <option value="BARATO">Barato</option>
          <option value="MEDIO">Medio</option>
          <option value="CARO">Caro</option>
        </select>
      </SearchBar>

      {/* Table */}
      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>Cargando...</div>
      ) : (
        <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#F2E5C8" }}>
                {["Nombre", "Estado", "Región", "Nivel", "Días", "Estilos", "Acciones"].map(h => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>No se encontraron destinos</td></tr>
              ) : filtered.map((d, i) => {
                let estilos: string[] = [];
                try { estilos = d.estilosJson ? JSON.parse(d.estilosJson) : []; } catch { estilos = []; }
                const badge = d.nivelPrecios ? PRECIO_BADGE[d.nivelPrecios] : null;
                return (
                  <tr key={d.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                    <td style={{ padding: "12px 16px", fontWeight: 600, color: "#064E3B" }}>{d.nombre}</td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{d.estadoSigla}</td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{d.macroregion ? (MACRO_LABELS[d.macroregion] ?? d.macroregion) : "—"}</td>
                    <td style={{ padding: "12px 16px" }}>
                      {badge && d.nivelPrecios ? (
                        <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: badge.bg, color: badge.color }}>
                          {d.nivelPrecios}
                        </span>
                      ) : "—"}
                    </td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{d.diasIdeales ?? "—"}</td>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                        {estilos.slice(0, 3).map(e => (
                          <span key={e} style={{ padding: "2px 8px", borderRadius: 12, fontSize: 11, fontWeight: 600, background: "#e6f4f3", color: "#009D91" }}>{e}</span>
                        ))}
                        {estilos.length > 3 && <span style={{ fontSize: 11, color: "#5a7566" }}>+{estilos.length - 3}</span>}
                      </div>
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button onClick={() => openEdit(d)} style={{ padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B" }}><Edit2 size={14} /></button>
                        <button onClick={() => void handleDelete(d.id)} style={{ padding: "6px 10px", background: "#fee2e2", border: "none", borderRadius: 6, cursor: "pointer", color: "#dc2626" }}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* SlideOver */}
      <SlideOver open={slideOpen} onClose={handleClose} title={isEdit ? "Editar destino" : "Nuevo destino"} width={540}>
        <div>
          {/* Nombre + Slug */}
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Nombre *</label>
              <input style={inputStyle} value={form.nombre} onChange={e => handleNombreChange(e.target.value)} placeholder="São Paulo" />
            </div>
            <div>
              <label style={labelStyle}>Slug *</label>
              <input style={inputStyle} value={form.slug} onChange={e => setField("slug", e.target.value)} placeholder="sao-paulo" />
            </div>
          </div>

          {/* Estado + Sigla */}
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Estado</label>
              <input style={inputStyle} value={form.estado} onChange={e => setField("estado", e.target.value)} placeholder="São Paulo" />
            </div>
            <div>
              <label style={labelStyle}>Sigla</label>
              <input style={inputStyle} value={form.estadoSigla} onChange={e => setField("estadoSigla", e.target.value)} placeholder="SP" maxLength={2} />
            </div>
          </div>

          {/* Macroregion + Corredor */}
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Macroregión</label>
              <select style={{ ...inputStyle }} value={form.macroregion} onChange={e => setField("macroregion", e.target.value as Macroregion | "")}>
                <option value="">— Seleccionar —</option>
                {Object.entries(MACRO_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Corredor</label>
              <input style={inputStyle} value={form.corredor} onChange={e => setField("corredor", e.target.value)} placeholder="Corredor turístico" />
            </div>
          </div>

          {/* Aeropuerto + Días */}
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Aeropuerto</label>
              <input style={inputStyle} value={form.aeropuerto} onChange={e => setField("aeropuerto", e.target.value)} placeholder="GRU" />
            </div>
            <div>
              <label style={labelStyle}>Días ideales</label>
              <input style={inputStyle} type="number" min="1" value={form.diasIdeales} onChange={e => setField("diasIdeales", e.target.value)} placeholder="3" />
            </div>
          </div>

          {/* Nivel precios */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Nivel de precios</label>
            <select style={{ ...inputStyle }} value={form.nivelPrecios} onChange={e => setField("nivelPrecios", e.target.value as NivelPrecios | "")}>
              <option value="">— Seleccionar —</option>
              <option value="BARATO">Barato</option>
              <option value="MEDIO">Medio</option>
              <option value="CARO">Caro</option>
            </select>
          </div>

          {/* Estilos */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Estilos de viaje</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {ESTILOS.map(e => {
                const checked = form.estilos.includes(e);
                return (
                  <button
                    key={e}
                    type="button"
                    onClick={() => toggleEstilo(e)}
                    style={{
                      padding: "4px 12px",
                      borderRadius: 20,
                      fontSize: 12,
                      fontWeight: 600,
                      border: `1.5px solid ${checked ? "#009D91" : "#e8e4da"}`,
                      background: checked ? "#e6f4f3" : "white",
                      color: checked ? "#009D91" : "#5a7566",
                      cursor: "pointer",
                    }}
                  >
                    {e}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mejor época */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Mejor época</label>
            <input style={inputStyle} value={form.mejorEpoca} onChange={e => setField("mejorEpoca", e.target.value)} placeholder="Abril a octubre" />
          </div>

          {/* Resumen */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Resumen</label>
            <textarea style={textareaStyle} value={form.resumen} onChange={e => setField("resumen", e.target.value)} placeholder="Breve descripción del destino..." />
          </div>

          {/* Cómo llegar */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Cómo llegar</label>
            <textarea style={textareaStyle} value={form.comoLlegar} onChange={e => setField("comoLlegar", e.target.value)} placeholder="Instrucciones de acceso..." />
          </div>

          {/* Lo que nadie te cuenta */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Lo que nadie te cuenta</label>
            <textarea style={textareaStyle} value={form.loQueNadieTeCuenta} onChange={e => setField("loQueNadieTeCuenta", e.target.value)} placeholder="Tips secretos..." />
          </div>

          {/* Lat + Lon */}
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Latitud</label>
              <input style={inputStyle} type="number" step="any" value={form.lat} onChange={e => setField("lat", e.target.value)} placeholder="-23.5505" />
            </div>
            <div>
              <label style={labelStyle}>Longitud</label>
              <input style={inputStyle} type="number" step="any" value={form.lon} onChange={e => setField("lon", e.target.value)} placeholder="-46.6333" />
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: "flex", gap: 12, marginTop: 24, paddingTop: 20, borderTop: "1px solid #F2E5C8" }}>
            <button
              onClick={handleClose}
              style={{ flex: 1, padding: "11px 0", background: "#F2E5C8", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 600, color: "#064E3B", fontSize: 14 }}
            >
              Cancelar
            </button>
            <button
              onClick={() => void handleSave()}
              disabled={saving}
              style={{ flex: 2, padding: "11px 0", background: "#FFC928", border: "none", borderRadius: 8, cursor: saving ? "not-allowed" : "pointer", fontWeight: 700, color: "#064E3B", fontSize: 14, opacity: saving ? 0.7 : 1 }}
            >
              {saving ? "Guardando..." : (isEdit ? "Actualizar destino" : "Crear destino")}
            </button>
          </div>
        </div>
      </SlideOver>
    </div>
  );
}
