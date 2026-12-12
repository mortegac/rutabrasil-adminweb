import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import type { Organization } from "../../../types/schema";
import { Plus, Edit2, Trash2 } from "lucide-react";
import SlideOver from "../../../components/ui/SlideOver";
import SearchBar from "../../../components/ui/SearchBar";
import { usePermissions } from "../../../hooks/usePermissions";
import { inputStyle, labelStyle, fieldRow } from "../Catalog/catalogShared";

// Usuarios del panel: asignación de rol y organización por usuario
// (modelo UserOrganization; el alta en Cognito se hace vía seed/console).

const LIST_ALL = `
  query UsersAndOrgs {
    listUserOrganizations(limit: 500) {
      items { id userId role active organizationId organization { id name } }
    }
    listOrganizations(limit: 200) { items { id name active } }
    listCognitoUsers { sub email emailVerificado estado habilitado grupos creado }
  }
`;

const CREATE_UO = `
  mutation CreateUserOrganization($input: CreateUserOrganizationInput!) {
    createUserOrganization(input: $input) { id }
  }
`;

const UPDATE_UO = `
  mutation UpdateUserOrganization($input: UpdateUserOrganizationInput!) {
    updateUserOrganization(input: $input) { id }
  }
`;

const DELETE_UO = `
  mutation DeleteUserOrganization($input: DeleteUserOrganizationInput!) {
    deleteUserOrganization(input: $input) { id }
  }
`;

type Role = "ADMIN" | "PARTNER" | "CLIENT";

interface UserOrg {
  id: string;
  userId: string;
  role?: Role | null;
  active: boolean;
  organizationId: string;
  organization?: { id: string; name: string } | null;
}

interface UOForm {
  id: string;
  userId: string;
  role: Role | "";
  organizationId: string;
  active: boolean;
}

const emptyForm = (): UOForm => ({ id: "", userId: "", role: "", organizationId: "", active: true });

interface CognitoUser {
  sub: string;
  email: string | null;
  emailVerificado: boolean | null;
  estado: string | null;
  habilitado: boolean | null;
  grupos: string[] | null;
  creado: string | null;
}

// Estados de la cuenta en Cognito, en lenguaje claro
const ACCOUNT_STATUS: Record<string, string> = {
  CONFIRMED: "Confirmada",
  FORCE_CHANGE_PASSWORD: "Debe cambiar la contraseña",
  UNCONFIRMED: "Sin confirmar",
  RESET_REQUIRED: "Debe restablecer la contraseña",
};

const thStyle: React.CSSProperties = { padding: "12px 16px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" };
const sectionTitle: React.CSSProperties = { margin: "28px 0 4px", fontSize: 16, fontWeight: 700, color: "#064E3B" };
const sectionHint: React.CSSProperties = { margin: "0 0 12px", color: "#5a7566", fontSize: 13 };

const ROLE_BADGE: Record<string, { bg: string; color: string }> = {
  ADMIN: { bg: "#064E3B", color: "white" },
  PARTNER: { bg: "#FFC928", color: "#064E3B" },
  CLIENT: { bg: "#e6f4f3", color: "#009D91" },
};

export default function UsersPage() {
  const { canWrite } = usePermissions();
  const [items, setItems] = useState<UserOrg[]>([]);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [accounts, setAccounts] = useState<CognitoUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [slideOpen, setSlideOpen] = useState(false);
  const [form, setForm] = useState<UOForm>(emptyForm());
  const [search, setSearch] = useState("");
  const isEdit = !!form.id;

  async function load() {
    setLoading(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await (client as any).graphql({ query: LIST_ALL });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const d = (res as any).data;
      setItems((d?.listUserOrganizations?.items ?? []).sort((a: UserOrg, b: UserOrg) => a.userId.localeCompare(b.userId)));
      setOrgs(d?.listOrganizations?.items ?? []);
      setAccounts(d?.listCognitoUsers ?? []);
    } catch {
      toast.error("Error cargando usuarios");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function setField<K extends keyof UOForm>(key: K, val: UOForm[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  function handleClose() { setSlideOpen(false); setForm(emptyForm()); }

  async function handleSave() {
    if (!form.userId.trim()) { toast.error("El usuario (email o sub de Cognito) es obligatorio"); return; }
    if (!form.organizationId) { toast.error("Selecciona una organización"); return; }
    setSaving(true);
    try {
      const input: Record<string, unknown> = {
        userId: form.userId.trim(),
        role: form.role || null,
        organizationId: form.organizationId,
        active: form.active,
      };
      if (isEdit) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: UPDATE_UO, variables: { input: { ...input, id: form.id } } });
        toast.success("Usuario actualizado");
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: CREATE_UO, variables: { input } });
        toast.success("Usuario creado");
      }
      handleClose();
      void load();
    } catch {
      toast.error("Error guardando usuario");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Quitar este usuario de su organización?")) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: DELETE_UO, variables: { input: { id } } });
      setItems((prev) => prev.filter((u) => u.id !== id));
      toast.success("Usuario eliminado");
    } catch {
      toast.error("Error eliminando usuario");
    }
  }

  const q = search.toLowerCase();
  const filtered = items.filter((u) => !q || u.userId.toLowerCase().includes(q));
  const filteredAccounts = accounts.filter((a) => !q || (a.email ?? "").toLowerCase().includes(q) || a.sub.toLowerCase().includes(q));
  // Rol por organización de una cuenta: el registro puede guardar el email o el sub
  const orgRoleOf = (a: CognitoUser) => items.find((u) => u.userId === a.email || u.userId === a.sub);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Usuarios</h1>
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>{accounts.length} cuentas de acceso · {items.length} con rol asignado por organización</p>
        </div>
        {canWrite && (
          <button onClick={() => { setForm(emptyForm()); setSlideOpen(true); }}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}>
            <Plus size={16} /> Nuevo usuario
          </button>
        )}
      </div>

      <SearchBar value={search} onChange={setSearch} placeholder="Buscar por email o id..." />

      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>Cargando...</div>
      ) : (<>
        <h2 style={{ ...sectionTitle, marginTop: 20 }}>Cuentas de acceso</h2>
        <p style={sectionHint}>Usuarios creados en Cognito: pueden iniciar sesión según su grupo.</p>
        <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#F2E5C8" }}>
                {["Email", "Grupos", "Cuenta", "Organización", "Creado"].map((h) => <th key={h} style={thStyle}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {filteredAccounts.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>{accounts.length === 0 ? "No hay cuentas en Cognito" : "Ninguna cuenta coincide con la búsqueda"}</td></tr>
              ) : filteredAccounts.map((a, i) => {
                const uo = orgRoleOf(a);
                return (
                  <tr key={a.sub} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                    <td style={{ padding: "12px 16px", fontWeight: 600, color: "#064E3B" }}>
                      {a.email ?? a.sub}
                      {a.emailVerificado === false && <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 500, color: "#b45309" }}>email sin verificar</span>}
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      {(a.grupos ?? []).length === 0 ? <span style={{ color: "#b45309", fontSize: 13 }}>Sin grupo</span> : (a.grupos ?? []).map((g) => {
                        const badge = ROLE_BADGE[g];
                        return <span key={g} style={{ marginRight: 6, padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: badge?.bg ?? "#eee", color: badge?.color ?? "#333" }}>{g}</span>;
                      })}
                    </td>
                    <td style={{ padding: "12px 16px", fontSize: 14, color: a.habilitado === false ? "#dc2626" : "#5a7566" }}>
                      {a.habilitado === false ? "Deshabilitada" : (ACCOUNT_STATUS[a.estado ?? ""] ?? a.estado ?? "—")}
                    </td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{uo ? `${uo.organization?.name ?? "—"}${uo.role ? ` · ${uo.role}` : ""}` : "Sin asignar"}</td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{a.creado ? new Date(a.creado).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" }) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <h2 style={sectionTitle}>Roles por organización</h2>
        <p style={sectionHint}>Asignación de un usuario a una organización con un rol. Se crea con "Nuevo usuario".</p>
        <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#F2E5C8" }}>
                {["Usuario", "Organización", "Rol", "Estado", "Acciones"].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>Ningún usuario tiene un rol por organización todavía</td></tr>
              ) : filtered.map((u, i) => {
                const badge = u.role ? ROLE_BADGE[u.role] : null;
                return (
                  <tr key={u.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                    <td style={{ padding: "12px 16px", fontWeight: 600, color: "#064E3B" }}>{u.userId}</td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{u.organization?.name ?? "—"}</td>
                    <td style={{ padding: "12px 16px" }}>
                      {badge ? <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: badge.bg, color: badge.color }}>{u.role}</span> : "—"}
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: u.active ? "#dcfce7" : "#fee2e2", color: u.active ? "#15803d" : "#dc2626" }}>
                        {u.active ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      {canWrite && (
                        <div style={{ display: "flex", gap: 8 }}>
                          <button onClick={() => { setForm({ id: u.id, userId: u.userId, role: (u.role as Role) ?? "", organizationId: u.organizationId, active: u.active }); setSlideOpen(true); }}
                            style={{ padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B" }}><Edit2 size={14} /></button>
                          <button onClick={() => void handleDelete(u.id)} style={{ padding: "6px 10px", background: "#fee2e2", border: "none", borderRadius: 6, cursor: "pointer", color: "#dc2626" }}><Trash2 size={14} /></button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </>)}

      <SlideOver open={slideOpen} onClose={handleClose} title={isEdit ? "Editar usuario" : "Nuevo usuario"} width={480}>
        <div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Usuario (email o sub de Cognito) *</label>
            <input style={inputStyle} value={form.userId} onChange={(e) => setField("userId", e.target.value)} placeholder="persona@rutabrasil.co" disabled={isEdit} />
          </div>
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Organización *</label>
              <select style={inputStyle} value={form.organizationId} onChange={(e) => setField("organizationId", e.target.value)}>
                <option value="">— Seleccionar —</option>
                {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Rol</label>
              <select style={inputStyle} value={form.role} onChange={(e) => setField("role", e.target.value as Role | "")}>
                <option value="">— Seleccionar —</option>
                <option value="ADMIN">ADMIN</option>
                <option value="PARTNER">PARTNER</option>
                <option value="CLIENT">CLIENT</option>
              </select>
            </div>
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, fontSize: 14, color: "#18372e", cursor: "pointer" }}>
            <input type="checkbox" checked={form.active} onChange={(e) => setField("active", e.target.checked)} /> Activo
          </label>
          <p style={{ fontSize: 12, color: "#5a7566", background: "#fffdf8", border: "1px solid #F2E5C8", borderRadius: 8, padding: "8px 10px" }}>
            Este módulo asigna rol y organización. El alta de la cuenta en Cognito se hace con el seed del backend o la consola AWS.
          </p>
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
