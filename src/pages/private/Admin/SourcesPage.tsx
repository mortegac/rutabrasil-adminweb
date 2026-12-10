import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import { Plus, Edit2, Trash2, ExternalLink } from "lucide-react";
import SlideOver from "../../../components/ui/SlideOver";
import SearchBar from "../../../components/ui/SearchBar";
import { usePermissions } from "../../../hooks/usePermissions";
import { inputStyle, labelStyle, fieldRow, selectStyle } from "../Catalog/catalogShared";

// Fuentes de datos (DataSource): de dónde salió cada dato cargado en la base.
// CRUD completo: listar, crear, editar y eliminar orígenes.

const LIST_SOURCES = `
  query ListSources {
    listDataSources(limit: 1000) {
      items { id url detalle metodo fechaEjecucion usuarioCreacion categoria updatedAt }
    }
  }
`;
const CREATE_SOURCE = `
  mutation CreateDataSource($input: CreateDataSourceInput!) { createDataSource(input: $input) { id } }
`;
const UPDATE_SOURCE = `
  mutation UpdateDataSource($input: UpdateDataSourceInput!) { updateDataSource(input: $input) { id } }
`;
const DELETE_SOURCE = `
  mutation DeleteDataSource($input: DeleteDataSourceInput!) { deleteDataSource(input: $input) { id } }
`;

interface Source {
  id: string; url: string; detalle: string;
  metodo?: "WEBSCRAPING" | "API" | null;
  fechaEjecucion: string; usuarioCreacion: string; categoria: string; updatedAt: string;
}

interface Form {
  id: string; url: string; detalle: string; metodo: "WEBSCRAPING" | "API";
  fechaEjecucion: string; usuarioCreacion: string; categoria: string;
}

const emptyForm = (): Form => ({
  id: "", url: "", detalle: "", metodo: "WEBSCRAPING",
  fechaEjecucion: new Date().toISOString(), usuarioCreacion: "manu", categoria: "",
});

const METODO_BADGE: Record<string, { bg: string; color: string }> = {
  WEBSCRAPING: { bg: "#e6f4f3", color: "#009D91" },
  API: { bg: "#064E3B", color: "white" },
};

export default function SourcesPage() {
  const { canWrite } = usePermissions();
  const [items, setItems] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [slideOpen, setSlideOpen] = useState(false);
  const [form, setForm] = useState<Form>(emptyForm());
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("");
  const isEdit = !!form.id;

  async function load() {
    setLoading(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await (client as any).graphql({ query: LIST_SOURCES });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const list: Source[] = (res as any).data?.listDataSources?.items ?? [];
      list.sort((a, b) => b.fechaEjecucion.localeCompare(a.fechaEjecucion));
      setItems(list);
    } catch {
      toast.error("Error cargando las fuentes");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  const categorias = useMemo(() => [...new Set(items.map((s) => s.categoria))].sort(), [items]);

  function setField<K extends keyof Form>(key: K, val: Form[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }
  function handleClose() { setSlideOpen(false); setForm(emptyForm()); }

  async function handleSave() {
    if (!form.url.trim() || !/^https?:\/\//.test(form.url.trim())) { toast.error("La URL es obligatoria y debe comenzar con http:// o https://"); return; }
    if (!form.detalle.trim()) { toast.error("El detalle de la información obtenida es obligatorio"); return; }
    if (!form.categoria.trim()) { toast.error("La categoría es obligatoria (ej: catalogo/bonito, tasas-cambio)"); return; }
    if (!form.usuarioCreacion.trim()) { toast.error("El usuario de creación es obligatorio"); return; }
    setSaving(true);
    try {
      const input: Record<string, unknown> = {
        url: form.url.trim(), detalle: form.detalle.trim(), metodo: form.metodo,
        fechaEjecucion: form.fechaEjecucion, usuarioCreacion: form.usuarioCreacion.trim(),
        categoria: form.categoria.trim(),
      };
      if (isEdit) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: UPDATE_SOURCE, variables: { input: { ...input, id: form.id } } });
        toast.success("Fuente actualizada");
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: CREATE_SOURCE, variables: { input } });
        toast.success("Fuente creada");
      }
      handleClose();
      void load();
    } catch {
      toast.error("Error guardando la fuente");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta fuente del registro?")) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: DELETE_SOURCE, variables: { input: { id } } });
      setItems((prev) => prev.filter((s) => s.id !== id));
      toast.success("Fuente eliminada");
    } catch {
      toast.error("Error eliminando la fuente");
    }
  }

  const filtered = items.filter((s) => {
    const q = search.toLowerCase();
    const matchQ = !q || s.url.toLowerCase().includes(q) || s.detalle.toLowerCase().includes(q) || s.usuarioCreacion.toLowerCase().includes(q);
    const matchC = !filterCat || s.categoria === filterCat;
    return matchQ && matchC;
  });

  const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Fuentes de datos</h1>
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>
            {items.length} orígenes registrados · trazabilidad de la información cargada
          </p>
        </div>
        {canWrite && (
          <button onClick={() => { setForm(emptyForm()); setSlideOpen(true); }}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}>
            <Plus size={16} /> Nueva fuente
          </button>
        )}
      </div>

      <SearchBar value={search} onChange={setSearch} placeholder="Buscar por URL, detalle o usuario...">
        <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)} style={selectStyle}>
          <option value="">Todas las categorías</option>
          {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </SearchBar>

      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>Cargando...</div>
      ) : (
        <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#F2E5C8" }}>
                {["Fuente", "Método", "Categoría", "Ejecución", "Usuario", "Acciones"].map((h) => (
                  <th key={h} style={{ padding: "12px 14px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>Sin fuentes registradas</td></tr>
              ) : filtered.map((s, i) => {
                const badge = METODO_BADGE[s.metodo ?? "WEBSCRAPING"];
                return (
                  <tr key={s.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                    <td style={{ padding: "11px 14px", maxWidth: 420 }}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer"
                        style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600, color: "#009D91", fontSize: 13, textDecoration: "none", wordBreak: "break-all" }}>
                        <ExternalLink size={13} style={{ flexShrink: 0 }} />
                        {s.url.replace(/^https?:\/\//, "").slice(0, 60)}{s.url.replace(/^https?:\/\//, "").length > 60 ? "…" : ""}
                      </a>
                      <div style={{ fontSize: 12, color: "#5a7566", marginTop: 3 }}>{s.detalle.slice(0, 110)}{s.detalle.length > 110 ? "…" : ""}</div>
                    </td>
                    <td style={{ padding: "11px 14px" }}>
                      <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700, background: badge.bg, color: badge.color }}>{s.metodo ?? "—"}</span>
                    </td>
                    <td style={{ padding: "11px 14px" }}>
                      <span style={{ padding: "3px 10px", borderRadius: 12, fontSize: 11, fontWeight: 600, background: "#F2E5C8", color: "#064E3B" }}>{s.categoria}</span>
                    </td>
                    <td style={{ padding: "11px 14px", color: "#5a7566", fontSize: 13, whiteSpace: "nowrap" }}>{fecha(s.fechaEjecucion)}</td>
                    <td style={{ padding: "11px 14px", color: "#18372e", fontSize: 13 }}>{s.usuarioCreacion}</td>
                    <td style={{ padding: "11px 14px" }}>
                      {canWrite && (
                        <div style={{ display: "flex", gap: 8 }}>
                          <button onClick={() => { setForm({ id: s.id, url: s.url, detalle: s.detalle, metodo: (s.metodo as Form["metodo"]) ?? "WEBSCRAPING", fechaEjecucion: s.fechaEjecucion, usuarioCreacion: s.usuarioCreacion, categoria: s.categoria }); setSlideOpen(true); }}
                            style={{ padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B" }}><Edit2 size={14} /></button>
                          <button onClick={() => void handleDelete(s.id)}
                            style={{ padding: "6px 10px", background: "#fee2e2", border: "none", borderRadius: 6, cursor: "pointer", color: "#dc2626" }}><Trash2 size={14} /></button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <SlideOver open={slideOpen} onClose={handleClose} title={isEdit ? "Editar fuente" : "Nueva fuente"} width={520}>
        <div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>URL completa (con query params) *</label>
            <input style={inputStyle} value={form.url} onChange={(e) => setField("url", e.target.value)} placeholder="https://ejemplo.com/pagina?param=1" />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Detalle de la información obtenida *</label>
            <textarea style={{ ...inputStyle, minHeight: 80, resize: "vertical" }} value={form.detalle}
              onChange={(e) => setField("detalle", e.target.value)} placeholder="Qué datos se extrajeron de esta fuente..." />
          </div>
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Método *</label>
              <select style={inputStyle} value={form.metodo} onChange={(e) => setField("metodo", e.target.value as Form["metodo"])}>
                <option value="WEBSCRAPING">WEBSCRAPING (contenido web)</option>
                <option value="API">API (consumo de servicio)</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Categoría *</label>
              <input style={inputStyle} value={form.categoria} onChange={(e) => setField("categoria", e.target.value)} placeholder="catalogo/bonito · tasas-cambio" list="cats" />
              <datalist id="cats">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
            </div>
          </div>
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Usuario de creación *</label>
              <input style={inputStyle} value={form.usuarioCreacion} onChange={(e) => setField("usuarioCreacion", e.target.value)} placeholder="manu, claude code, chatgpt…" />
            </div>
            <div>
              <label style={labelStyle}>Fecha de ejecución</label>
              <input style={inputStyle} type="datetime-local"
                value={form.fechaEjecucion ? form.fechaEjecucion.slice(0, 16) : ""}
                onChange={(e) => setField("fechaEjecucion", e.target.value ? new Date(e.target.value).toISOString() : new Date().toISOString())} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
            <button onClick={handleClose} style={{ flex: 1, padding: "10px 18px", background: "white", color: "#064E3B", border: "1px solid #e8e4da", borderRadius: 8, cursor: "pointer", fontWeight: 600 }}>Cancelar</button>
            <button onClick={() => void handleSave()} disabled={saving} style={{ flex: 1, padding: "10px 18px", background: "#064E3B", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700 }}>
              {saving ? "Guardando..." : isEdit ? "Actualizar" : "Crear"}
            </button>
          </div>
        </div>
      </SlideOver>
    </div>
  );
}
