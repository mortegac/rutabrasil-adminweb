import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { client } from "@/lib/amplify-client";
import type { Ruta } from "@/types/schema";
import { Plus, Edit2, Trash2 } from "lucide-react";
import SlideOver from "@/components/ui/SlideOver";
import SearchBar from "@/components/ui/SearchBar";

// ─── GraphQL ────────────────────────────────────────────────────────────────

const LIST_RUTAS = `
  query ListRutas {
    listRutas {
      items {
        id titulo dias destinoSlugsJson macroregionesJson
        perfil presupuestoBaseUSD descripcion tips createdAt
      }
    }
  }
`;

const CREATE_RUTA = `
  mutation CreateRuta($input: CreateRutaInput!) {
    createRuta(input: $input) { id }
  }
`;

const UPDATE_RUTA = `
  mutation UpdateRuta($input: UpdateRutaInput!) {
    updateRuta(input: $input) { id }
  }
`;

const DELETE_RUTA = `
  mutation DeleteRuta($input: DeleteRutaInput!) {
    deleteRuta(input: $input) { id }
  }
`;

// ─── Types ───────────────────────────────────────────────────────────────────

type Perfil = "EXPRESS" | "CLASICA" | "EPICA";
type Macroregion = "NORTE" | "NORDESTE" | "CENTRO_OESTE" | "SUDESTE" | "SUL";

const MACROREGIONES: Macroregion[] = ["NORTE", "NORDESTE", "CENTRO_OESTE", "SUDESTE", "SUL"];

const MACRO_LABELS: Record<string, string> = {
  NORDESTE: "Nordeste", SUDESTE: "Sudeste", SUL: "Sul",
  NORTE: "Norte", CENTRO_OESTE: "Centro-Oeste",
};

const PERFIL_BADGE: Record<string, { bg: string; color: string }> = {
  EXPRESS: { bg: "#FFC928", color: "#064E3B" },
  CLASICA: { bg: "#009D91", color: "white" },
  EPICA:   { bg: "#064E3B", color: "white" },
};

interface RutaForm {
  id: string;
  titulo: string;
  dias: string;
  perfil: Perfil | "";
  destinoSlugsText: string;
  macroregiones: Macroregion[];
  presupuestoBaseUSD: string;
  descripcion: string;
  tips: string;
}

function emptyForm(): RutaForm {
  return {
    id: "", titulo: "", dias: "", perfil: "",
    destinoSlugsText: "", macroregiones: [],
    presupuestoBaseUSD: "", descripcion: "", tips: "",
  };
}

function rutaToForm(r: Ruta): RutaForm {
  let macroregiones: Macroregion[] = [];
  try { macroregiones = r.macroregionesJson ? JSON.parse(r.macroregionesJson) : []; } catch { macroregiones = []; }
  let destinoSlugsText = "";
  try {
    const slugs: string[] = r.destinoSlugsJson ? JSON.parse(r.destinoSlugsJson) : [];
    destinoSlugsText = slugs.join("\n");
  } catch { destinoSlugsText = ""; }
  return {
    id: r.id,
    titulo: r.titulo ?? "",
    dias: r.dias != null ? String(r.dias) : "",
    perfil: (r.perfil as Perfil) ?? "",
    destinoSlugsText,
    macroregiones,
    presupuestoBaseUSD: r.presupuestoBaseUSD != null ? String(r.presupuestoBaseUSD) : "",
    descripcion: r.descripcion ?? "",
    tips: r.tips ?? "",
  };
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function RutasPage() {
  const [items, setItems] = useState<Ruta[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [slideOpen, setSlideOpen] = useState(false);
  const [form, setForm] = useState<RutaForm>(emptyForm());
  const isEdit = !!form.id;

  const [search, setSearch] = useState("");
  const [filterPerfil, setFilterPerfil] = useState("");

  async function load() {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await (client as any).graphql({ query: LIST_RUTAS });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setItems((res as any).data?.listRutas?.items ?? []);
    } catch {
      toast.error("Error cargando rutas");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function openNew() { setForm(emptyForm()); setSlideOpen(true); }
  function openEdit(r: Ruta) { setForm(rutaToForm(r)); setSlideOpen(true); }
  function handleClose() { setSlideOpen(false); setForm(emptyForm()); }

  function setField<K extends keyof RutaForm>(key: K, val: RutaForm[K]) {
    setForm(prev => ({ ...prev, [key]: val }));
  }

  function toggleMacro(m: Macroregion) {
    setForm(prev => ({
      ...prev,
      macroregiones: prev.macroregiones.includes(m)
        ? prev.macroregiones.filter(x => x !== m)
        : [...prev.macroregiones, m],
    }));
  }

  async function handleSave() {
    if (!form.titulo.trim()) { toast.error("Título es obligatorio"); return; }
    if (!form.dias) { toast.error("Días es obligatorio"); return; }
    setSaving(true);
    try {
      const slugs = form.destinoSlugsText
        .split("\n")
        .map(s => s.trim())
        .filter(Boolean);
      const input: Record<string, unknown> = {
        titulo: form.titulo,
        dias: Number(form.dias),
        perfil: form.perfil || null,
        destinoSlugsJson: slugs.length ? JSON.stringify(slugs) : null,
        macroregionesJson: form.macroregiones.length ? JSON.stringify(form.macroregiones) : null,
        presupuestoBaseUSD: form.presupuestoBaseUSD ? Number(form.presupuestoBaseUSD) : null,
        descripcion: form.descripcion || null,
        tips: form.tips || null,
      };

      if (isEdit) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: UPDATE_RUTA, variables: { input: { ...input, id: form.id } } });
        toast.success("Ruta actualizada");
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: CREATE_RUTA, variables: { input } });
        toast.success("Ruta creada");
      }
      handleClose();
      void load();
    } catch {
      toast.error("Error guardando ruta");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta ruta?")) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: DELETE_RUTA, variables: { input: { id } } });
      setItems(prev => prev.filter(r => r.id !== id));
      toast.success("Ruta eliminada");
    } catch {
      toast.error("Error eliminando ruta");
    }
  }

  const filtered = items.filter(r => {
    const q = search.toLowerCase();
    const matchSearch = !q || r.titulo?.toLowerCase().includes(q);
    const matchPerfil = !filterPerfil || r.perfil === filterPerfil;
    return matchSearch && matchPerfil;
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

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Rutas</h1>
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>{items.length} rutas registradas</p>
        </div>
        <button
          onClick={openNew}
          style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}
        >
          <Plus size={16} /> Nueva ruta
        </button>
      </div>

      {/* Search */}
      <SearchBar value={search} onChange={setSearch} placeholder="Buscar por título...">
        <select value={filterPerfil} onChange={e => setFilterPerfil(e.target.value)} style={selectStyle}>
          <option value="">Todos los perfiles</option>
          <option value="EXPRESS">Express</option>
          <option value="CLASICA">Clásica</option>
          <option value="EPICA">Épica</option>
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
                {["Título", "Días", "Perfil", "Macroregiones", "Presupuesto USD", "Acciones"].map(h => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>No se encontraron rutas</td></tr>
              ) : filtered.map((r, i) => {
                let macros: string[] = [];
                try { macros = r.macroregionesJson ? JSON.parse(r.macroregionesJson) : []; } catch { macros = []; }
                const badge = r.perfil ? PERFIL_BADGE[r.perfil] : null;
                return (
                  <tr key={r.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                    <td style={{ padding: "12px 16px", fontWeight: 600, color: "#064E3B" }}>{r.titulo}</td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{r.dias}</td>
                    <td style={{ padding: "12px 16px" }}>
                      {badge && r.perfil ? (
                        <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: badge.bg, color: badge.color }}>{r.perfil}</span>
                      ) : "—"}
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                        {macros.map(m => (
                          <span key={m} style={{ padding: "2px 8px", borderRadius: 12, fontSize: 11, fontWeight: 600, background: "#e6f4f3", color: "#009D91" }}>{MACRO_LABELS[m] ?? m}</span>
                        ))}
                      </div>
                    </td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>
                      {r.presupuestoBaseUSD != null ? `$${r.presupuestoBaseUSD}` : "—"}
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button onClick={() => openEdit(r)} style={{ padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B" }}><Edit2 size={14} /></button>
                        <button onClick={() => void handleDelete(r.id)} style={{ padding: "6px 10px", background: "#fee2e2", border: "none", borderRadius: 6, cursor: "pointer", color: "#dc2626" }}><Trash2 size={14} /></button>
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
      <SlideOver open={slideOpen} onClose={handleClose} title={isEdit ? "Editar ruta" : "Nueva ruta"} width={520}>
        <div>
          {/* Título */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Título *</label>
            <input style={inputStyle} value={form.titulo} onChange={e => setField("titulo", e.target.value)} placeholder="Nordeste Clásico" />
          </div>

          {/* Días + Perfil */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div>
              <label style={labelStyle}>Días *</label>
              <input style={inputStyle} type="number" min="1" value={form.dias} onChange={e => setField("dias", e.target.value)} placeholder="10" />
            </div>
            <div>
              <label style={labelStyle}>Perfil</label>
              <select style={{ ...inputStyle }} value={form.perfil} onChange={e => setField("perfil", e.target.value as Perfil | "")}>
                <option value="">— Seleccionar —</option>
                <option value="EXPRESS">Express</option>
                <option value="CLASICA">Clásica</option>
                <option value="EPICA">Épica</option>
              </select>
            </div>
          </div>

          {/* Presupuesto */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Presupuesto base (USD)</label>
            <input style={inputStyle} type="number" min="0" value={form.presupuestoBaseUSD} onChange={e => setField("presupuestoBaseUSD", e.target.value)} placeholder="1500" />
          </div>

          {/* Macroregiones */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Macroregiones</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {MACROREGIONES.map(m => {
                const checked = form.macroregiones.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleMacro(m)}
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
                    {MACRO_LABELS[m]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Destino slugs */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Slugs de destinos</label>
            <textarea
              style={{ ...textareaStyle, fontFamily: "monospace", fontSize: 12 }}
              value={form.destinoSlugsText}
              onChange={e => setField("destinoSlugsText", e.target.value)}
              placeholder={"sao-paulo\nrio-de-janeiro\nsalvador"}
              rows={4}
            />
            <p style={{ margin: "4px 0 0", fontSize: 11, color: "#5a7566" }}>Un slug por línea</p>
          </div>

          {/* Descripción */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Descripción</label>
            <textarea style={textareaStyle} value={form.descripcion} onChange={e => setField("descripcion", e.target.value)} placeholder="Descripción de la ruta..." />
          </div>

          {/* Tips */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Tips</label>
            <textarea style={textareaStyle} value={form.tips} onChange={e => setField("tips", e.target.value)} placeholder="Consejos para el viajero..." />
          </div>

          {/* Actions */}
          <div style={{ display: "flex", gap: 12, marginTop: 24, paddingTop: 20, borderTop: "1px solid #F2E5C8" }}>
            <button onClick={handleClose} style={{ flex: 1, padding: "11px 0", background: "#F2E5C8", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 600, color: "#064E3B", fontSize: 14 }}>
              Cancelar
            </button>
            <button onClick={() => void handleSave()} disabled={saving} style={{ flex: 2, padding: "11px 0", background: "#FFC928", border: "none", borderRadius: 8, cursor: saving ? "not-allowed" : "pointer", fontWeight: 700, color: "#064E3B", fontSize: 14, opacity: saving ? 0.7 : 1 }}>
              {saving ? "Guardando..." : (isEdit ? "Actualizar ruta" : "Crear ruta")}
            </button>
          </div>
        </div>
      </SlideOver>
    </div>
  );
}
