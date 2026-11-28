import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { client } from "@/lib/amplify-client";
import { Plus, Edit2, Trash2 } from "lucide-react";
import SlideOver from "@/components/ui/SlideOver";
import SearchBar from "@/components/ui/SearchBar";

// ─── GraphQL ────────────────────────────────────────────────────────────────

const LIST_LOGISTICA = `
  query ListLogisticaItems {
    listLogisticaItems {
      items {
        id categoria titulo contenido orden createdAt
      }
    }
  }
`;

const CREATE_LOGISTICA = `
  mutation CreateLogisticaItem($input: CreateLogisticaItemInput!) {
    createLogisticaItem(input: $input) { id }
  }
`;

const UPDATE_LOGISTICA = `
  mutation UpdateLogisticaItem($input: UpdateLogisticaItemInput!) {
    updateLogisticaItem(input: $input) { id }
  }
`;

const DELETE_LOGISTICA = `
  mutation DeleteLogisticaItem($input: DeleteLogisticaItemInput!) {
    deleteLogisticaItem(input: $input) { id }
  }
`;

// ─── Types ───────────────────────────────────────────────────────────────────

type Categoria = "CLIMA" | "DINERO" | "DOCUMENTACION" | "CONECTIVIDAD";

interface LogisticaItem {
  id: string;
  categoria: Categoria;
  titulo: string;
  contenido: string;
  orden: number;
  createdAt?: string;
}

interface LogisticaForm {
  id: string;
  categoria: Categoria | "";
  titulo: string;
  contenido: string;
  orden: string;
}

function emptyForm(): LogisticaForm {
  return { id: "", categoria: "", titulo: "", contenido: "", orden: "0" };
}

function itemToForm(item: LogisticaItem): LogisticaForm {
  return {
    id: item.id,
    categoria: item.categoria,
    titulo: item.titulo ?? "",
    contenido: item.contenido ?? "",
    orden: item.orden != null ? String(item.orden) : "0",
  };
}

const CAT_LABELS: Record<Categoria, string> = {
  CLIMA: "Clima",
  DINERO: "Dinero",
  DOCUMENTACION: "Documentación",
  CONECTIVIDAD: "Conectividad",
};

const CAT_COLORS: Record<Categoria, { bg: string; color: string }> = {
  CLIMA:         { bg: "#dbeafe", color: "#1d4ed8" },
  DINERO:        { bg: "#fef9c3", color: "#854d0e" },
  DOCUMENTACION: { bg: "#F2E5C8", color: "#064E3B" },
  CONECTIVIDAD:  { bg: "#e6f4f3", color: "#009D91" },
};

// ─── Component ───────────────────────────────────────────────────────────────

export default function LogisticaPage() {
  const [items, setItems] = useState<LogisticaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [slideOpen, setSlideOpen] = useState(false);
  const [form, setForm] = useState<LogisticaForm>(emptyForm());
  const isEdit = !!form.id;

  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("");

  async function load() {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await (client as any).graphql({ query: LIST_LOGISTICA });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = (res as any).data?.listLogisticaItems?.items ?? [];
      // Sort by orden
      const sorted = [...raw].sort((a: LogisticaItem, b: LogisticaItem) => (a.orden ?? 0) - (b.orden ?? 0));
      setItems(sorted);
    } catch {
      toast.error("Error cargando logística");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function openNew() { setForm(emptyForm()); setSlideOpen(true); }
  function openEdit(item: LogisticaItem) { setForm(itemToForm(item)); setSlideOpen(true); }
  function handleClose() { setSlideOpen(false); setForm(emptyForm()); }

  function setField<K extends keyof LogisticaForm>(key: K, val: LogisticaForm[K]) {
    setForm(prev => ({ ...prev, [key]: val }));
  }

  async function handleSave() {
    if (!form.titulo.trim()) { toast.error("Título es obligatorio"); return; }
    if (!form.categoria) { toast.error("Categoría es obligatoria"); return; }
    setSaving(true);
    try {
      const input: Record<string, unknown> = {
        categoria: form.categoria,
        titulo: form.titulo,
        contenido: form.contenido || null,
        orden: form.orden ? Number(form.orden) : 0,
      };

      if (isEdit) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: UPDATE_LOGISTICA, variables: { input: { ...input, id: form.id } } });
        toast.success("Ítem actualizado");
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: CREATE_LOGISTICA, variables: { input } });
        toast.success("Ítem creado");
      }
      handleClose();
      void load();
    } catch {
      toast.error("Error guardando ítem");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar este ítem de logística?")) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: DELETE_LOGISTICA, variables: { input: { id } } });
      setItems(prev => prev.filter(i => i.id !== id));
      toast.success("Ítem eliminado");
    } catch {
      toast.error("Error eliminando ítem");
    }
  }

  const filtered = items.filter(item => {
    const q = search.toLowerCase();
    const matchSearch = !q || item.titulo?.toLowerCase().includes(q) || item.contenido?.toLowerCase().includes(q);
    const matchCat = !filterCat || item.categoria === filterCat;
    return matchSearch && matchCat;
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

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Logística</h1>
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>{items.length} ítems registrados</p>
        </div>
        <button
          onClick={openNew}
          style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}
        >
          <Plus size={16} /> Nuevo ítem
        </button>
      </div>

      {/* Search */}
      <SearchBar value={search} onChange={setSearch} placeholder="Buscar por título o contenido...">
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)} style={selectStyle}>
          <option value="">Todas las categorías</option>
          {(Object.entries(CAT_LABELS) as [Categoria, string][]).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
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
                {["Categoría", "Título", "Contenido", "Orden", "Acciones"].map(h => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>No se encontraron ítems</td></tr>
              ) : filtered.map((item, i) => {
                const catColor = CAT_COLORS[item.categoria] ?? { bg: "#F2E5C8", color: "#064E3B" };
                const truncated = item.contenido
                  ? item.contenido.length > 100 ? item.contenido.slice(0, 100) + "..." : item.contenido
                  : "—";
                return (
                  <tr key={item.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                    <td style={{ padding: "12px 16px" }}>
                      <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: catColor.bg, color: catColor.color }}>
                        {CAT_LABELS[item.categoria] ?? item.categoria}
                      </span>
                    </td>
                    <td style={{ padding: "12px 16px", fontWeight: 600, color: "#064E3B" }}>{item.titulo}</td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 13, maxWidth: 300 }}>
                      <span style={{ display: "block" }}>{truncated}</span>
                    </td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14, textAlign: "center" }}>{item.orden}</td>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button onClick={() => openEdit(item)} style={{ padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B" }}><Edit2 size={14} /></button>
                        <button onClick={() => void handleDelete(item.id)} style={{ padding: "6px 10px", background: "#fee2e2", border: "none", borderRadius: 6, cursor: "pointer", color: "#dc2626" }}><Trash2 size={14} /></button>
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
      <SlideOver open={slideOpen} onClose={handleClose} title={isEdit ? "Editar ítem" : "Nuevo ítem de logística"} width={480}>
        <div>
          {/* Categoría */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Categoría *</label>
            <select style={{ ...inputStyle }} value={form.categoria} onChange={e => setField("categoria", e.target.value as Categoria | "")}>
              <option value="">— Seleccionar —</option>
              {(Object.entries(CAT_LABELS) as [Categoria, string][]).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>

          {/* Título + Orden */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 16, marginBottom: 16 }}>
            <div>
              <label style={labelStyle}>Título *</label>
              <input style={inputStyle} value={form.titulo} onChange={e => setField("titulo", e.target.value)} placeholder="Mejor temporada para viajar" />
            </div>
            <div>
              <label style={labelStyle}>Orden</label>
              <input style={{ ...inputStyle, width: 80 }} type="number" min="0" value={form.orden} onChange={e => setField("orden", e.target.value)} />
            </div>
          </div>

          {/* Contenido */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Contenido</label>
            <textarea
              style={{ ...inputStyle, resize: "vertical", minHeight: 180 }}
              value={form.contenido}
              onChange={e => setField("contenido", e.target.value)}
              placeholder="Información detallada sobre este ítem de logística..."
            />
          </div>

          {/* Actions */}
          <div style={{ display: "flex", gap: 12, marginTop: 24, paddingTop: 20, borderTop: "1px solid #F2E5C8" }}>
            <button onClick={handleClose} style={{ flex: 1, padding: "11px 0", background: "#F2E5C8", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 600, color: "#064E3B", fontSize: 14 }}>
              Cancelar
            </button>
            <button onClick={() => void handleSave()} disabled={saving} style={{ flex: 2, padding: "11px 0", background: "#FFC928", border: "none", borderRadius: 8, cursor: saving ? "not-allowed" : "pointer", fontWeight: 700, color: "#064E3B", fontSize: 14, opacity: saving ? 0.7 : 1 }}>
              {saving ? "Guardando..." : (isEdit ? "Actualizar ítem" : "Crear ítem")}
            </button>
          </div>
        </div>
      </SlideOver>
    </div>
  );
}
