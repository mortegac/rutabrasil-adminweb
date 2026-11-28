import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { client } from "@/lib/amplify-client";
import type { Organization } from "@/types/schema";
import { Plus, Edit2, Trash2 } from "lucide-react";
import SlideOver from "@/components/ui/SlideOver";
import SearchBar from "@/components/ui/SearchBar";

// ─── GraphQL ────────────────────────────────────────────────────────────────

const LIST_ORGANIZATIONS = `
  query ListOrganizations {
    listOrganizations {
      items {
        id name slug description active createdAt
      }
    }
  }
`;

const CREATE_ORGANIZATION = `
  mutation CreateOrganization($input: CreateOrganizationInput!) {
    createOrganization(input: $input) { id }
  }
`;

const UPDATE_ORGANIZATION = `
  mutation UpdateOrganization($input: UpdateOrganizationInput!) {
    updateOrganization(input: $input) { id }
  }
`;

const DELETE_ORGANIZATION = `
  mutation DeleteOrganization($input: DeleteOrganizationInput!) {
    deleteOrganization(input: $input) { id }
  }
`;

// ─── Types ───────────────────────────────────────────────────────────────────

interface OrgForm {
  id: string;
  name: string;
  slug: string;
  description: string;
  active: boolean;
}

function emptyForm(): OrgForm {
  return { id: "", name: "", slug: "", description: "", active: true };
}

function orgToForm(o: Organization): OrgForm {
  return {
    id: o.id,
    name: o.name ?? "",
    slug: o.slug ?? "",
    description: o.description ?? "",
    active: o.active,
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

export default function OrganizationsPage() {
  const [items, setItems] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [slideOpen, setSlideOpen] = useState(false);
  const [form, setForm] = useState<OrgForm>(emptyForm());
  const isEdit = !!form.id;

  const [search, setSearch] = useState("");

  async function load() {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await (client as any).graphql({ query: LIST_ORGANIZATIONS });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setItems((res as any).data?.listOrganizations?.items ?? []);
    } catch {
      toast.error("Error cargando organizaciones");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function openNew() { setForm(emptyForm()); setSlideOpen(true); }
  function openEdit(o: Organization) { setForm(orgToForm(o)); setSlideOpen(true); }
  function handleClose() { setSlideOpen(false); setForm(emptyForm()); }

  function setField<K extends keyof OrgForm>(key: K, val: OrgForm[K]) {
    setForm(prev => ({ ...prev, [key]: val }));
  }

  function handleNameChange(name: string) {
    setForm(prev => ({
      ...prev,
      name,
      slug: prev.id ? prev.slug : slugify(name),
    }));
  }

  async function handleSave() {
    if (!form.name.trim()) { toast.error("Nombre es obligatorio"); return; }
    if (!form.slug.trim()) { toast.error("Slug es obligatorio"); return; }
    setSaving(true);
    try {
      const input: Record<string, unknown> = {
        name: form.name,
        slug: form.slug,
        description: form.description || null,
        active: form.active,
      };

      if (isEdit) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: UPDATE_ORGANIZATION, variables: { input: { ...input, id: form.id } } });
        toast.success("Organización actualizada");
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: CREATE_ORGANIZATION, variables: { input } });
        toast.success("Organización creada");
      }
      handleClose();
      void load();
    } catch {
      toast.error("Error guardando organización");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta organización?")) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: DELETE_ORGANIZATION, variables: { input: { id } } });
      setItems(prev => prev.filter(o => o.id !== id));
      toast.success("Organización eliminada");
    } catch {
      toast.error("Error eliminando organización");
    }
  }

  const filtered = items.filter(o => {
    const q = search.toLowerCase();
    return !q || o.name?.toLowerCase().includes(q) || o.slug?.toLowerCase().includes(q);
  });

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
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Organizaciones</h1>
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>{items.length} organizaciones registradas</p>
        </div>
        <button
          onClick={openNew}
          style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}
        >
          <Plus size={16} /> Nueva organización
        </button>
      </div>

      {/* Search */}
      <SearchBar value={search} onChange={setSearch} placeholder="Buscar por nombre o slug..." />

      {/* Table */}
      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>Cargando...</div>
      ) : (
        <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#F2E5C8" }}>
                {["Nombre", "Slug", "Descripción", "Estado", "Acciones"].map(h => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>No se encontraron organizaciones</td></tr>
              ) : filtered.map((o, i) => (
                <tr key={o.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                  <td style={{ padding: "12px 16px", fontWeight: 600, color: "#064E3B" }}>{o.name}</td>
                  <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 13, fontFamily: "monospace" }}>{o.slug}</td>
                  <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14, maxWidth: 260 }}>
                    <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {o.description ?? "—"}
                    </span>
                  </td>
                  <td style={{ padding: "12px 16px" }}>
                    <span style={{
                      padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600,
                      background: o.active ? "#dcfce7" : "#fee2e2",
                      color: o.active ? "#166534" : "#dc2626",
                    }}>
                      {o.active ? "Activa" : "Inactiva"}
                    </span>
                  </td>
                  <td style={{ padding: "12px 16px" }}>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={() => openEdit(o)} style={{ padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B" }}><Edit2 size={14} /></button>
                      <button onClick={() => void handleDelete(o.id)} style={{ padding: "6px 10px", background: "#fee2e2", border: "none", borderRadius: 6, cursor: "pointer", color: "#dc2626" }}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* SlideOver */}
      <SlideOver open={slideOpen} onClose={handleClose} title={isEdit ? "Editar organización" : "Nueva organización"} width={480}>
        <div>
          {/* Nombre */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Nombre *</label>
            <input style={inputStyle} value={form.name} onChange={e => handleNameChange(e.target.value)} placeholder="Mi Organización" />
          </div>

          {/* Slug */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Slug *</label>
            <input style={inputStyle} value={form.slug} onChange={e => setField("slug", e.target.value)} placeholder="mi-organizacion" />
          </div>

          {/* Descripción */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Descripción</label>
            <textarea
              style={{ ...inputStyle, resize: "vertical", minHeight: 90 }}
              value={form.description}
              onChange={e => setField("description", e.target.value)}
              placeholder="Descripción de la organización..."
            />
          </div>

          {/* Active toggle */}
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Estado</label>
            <div
              onClick={() => setField("active", !form.active)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                cursor: "pointer",
                userSelect: "none",
              }}
            >
              <div style={{
                width: 44,
                height: 24,
                borderRadius: 12,
                background: form.active ? "#009D91" : "#e8e4da",
                position: "relative",
                transition: "background 0.2s",
              }}>
                <div style={{
                  position: "absolute",
                  top: 2,
                  left: form.active ? 22 : 2,
                  width: 20,
                  height: 20,
                  borderRadius: "50%",
                  background: "white",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                  transition: "left 0.2s",
                }} />
              </div>
              <span style={{ fontSize: 14, color: "#18372e", fontWeight: 500 }}>
                {form.active ? "Activa" : "Inactiva"}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: "flex", gap: 12, marginTop: 24, paddingTop: 20, borderTop: "1px solid #F2E5C8" }}>
            <button onClick={handleClose} style={{ flex: 1, padding: "11px 0", background: "#F2E5C8", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 600, color: "#064E3B", fontSize: 14 }}>
              Cancelar
            </button>
            <button onClick={() => void handleSave()} disabled={saving} style={{ flex: 2, padding: "11px 0", background: "#FFC928", border: "none", borderRadius: 8, cursor: saving ? "not-allowed" : "pointer", fontWeight: 700, color: "#064E3B", fontSize: 14, opacity: saving ? 0.7 : 1 }}>
              {saving ? "Guardando..." : (isEdit ? "Actualizar" : "Crear organización")}
            </button>
          </div>
        </div>
      </SlideOver>
    </div>
  );
}
