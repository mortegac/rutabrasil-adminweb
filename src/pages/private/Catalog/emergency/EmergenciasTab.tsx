import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Edit2, Eye, Phone, Plus, Trash2 } from "lucide-react";
import { client } from "../../../../lib/amplify-client";
import type { Destination, EmergencyContact } from "../../../../types/schema";
import SlideOver from "../../../../components/ui/SlideOver";
import SearchBar from "../../../../components/ui/SearchBar";
import { usePermissions } from "../../../../hooks/usePermissions";
import { selectStyle } from "../catalogShared";
import EmergencyDetail from "./EmergencyDetail";
import EmergencyFormPanel from "./EmergencyFormPanel";
import {
  CREATE_EMERGENCY, DELETE_EMERGENCY, EMERGENCY_TIPOS, EMERGENCY_TIPO_BADGE, EMERGENCY_TIPO_LABEL, Q_EMERGENCY, SIN_ZONA_LABEL, UPDATE_EMERGENCY,
  emergencyToForm, emptyEmergencyForm, formToInput, sortEs, telHref, validateEmergency, zonaOf,
  type EmergencyForm, type FormErrors,
} from "./emergencyShared";

const filterLabel: React.CSSProperties = { fontSize: 11, fontWeight: 700, color: "#5a7566", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 4 };
const th: React.CSSProperties = { padding: "12px 16px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" };
const td: React.CSSProperties = { padding: "12px 16px", fontSize: 14, color: "#5a7566" };
const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export default function EmergenciasTab({ destinations, initialDestinoId }: { destinations: Destination[]; initialDestinoId: string }) {
  const { canWrite } = usePermissions();
  const [all, setAll] = useState<EmergencyContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [destId, setDestId] = useState(initialDestinoId);
  const [zona, setZona] = useState("");
  const [tipo, setTipo] = useState("");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<EmergencyContact | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<EmergencyForm>(emptyEmergencyForm());
  const [errors, setErrors] = useState<FormErrors>({});

  async function load() {
    setLoading(true);
    try {
      let acc: EmergencyContact[] = [];
      let nextToken: string | null = null;
      do {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const res: any = await (client as any).graphql({ query: Q_EMERGENCY, variables: { nextToken } });
        const page = res?.data?.listEmergencyContacts;
        acc = [...acc, ...((page?.items ?? []) as EmergencyContact[])];
        nextToken = page?.nextToken ?? null;
      } while (nextToken);
      setAll(acc);
    } catch {
      toast.error("Error cargando los contactos de emergencia");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  const destName = (id: string) => destinations.find((d) => d.id === id)?.nombre ?? "Sin destino";
  const countByDest = useMemo(() => all.reduce<Record<string, number>>((m, e) => ({ ...m, [e.destinoId]: (m[e.destinoId] ?? 0) + 1 }), {}), [all]);
  const inDest = useMemo(() => all.filter((e) => !destId || e.destinoId === destId), [all, destId]);
  const zonas = useMemo(() => [...new Set(inDest.map(zonaOf).filter(Boolean))].sort(sortEs), [inDest]);
  const inZone = useMemo(() => inDest.filter((e) => !zona || (zona === "__todo__" ? zonaOf(e) === "" : zonaOf(e) === zona)), [inDest, zona]);
  const tipoCount = (t: string) => inZone.filter((e) => e.tipo === t).length;
  const filtered = useMemo(() => {
    const q = norm(search.trim());
    return inZone
      .filter((e) => (!tipo || e.tipo === tipo) && (!q || [e.nombre, e.telefono, e.direccion, e.zona].some((f) => norm(f).includes(q))))
      .sort((a, b) => sortEs(destName(a.destinoId), destName(b.destinoId)) || EMERGENCY_TIPOS.indexOf(a.tipo ?? "OTRO") - EMERGENCY_TIPOS.indexOf(b.tipo ?? "OTRO") || sortEs(a.nombre, b.nombre));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inZone, tipo, search, destinations]);

  function setField<K extends keyof EmergencyForm>(key: K, val: EmergencyForm[K]) {
    setForm((p) => ({ ...p, [key]: val }));
    setErrors((p) => ({ ...p, [key]: undefined }));
  }
  function openForm(f: EmergencyForm) { setErrors({}); setForm(f); setFormOpen(true); }
  function closeForm() { setFormOpen(false); setErrors({}); setForm(emptyEmergencyForm()); }

  async function handleSave() {
    const errs = validateEmergency(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const input = formToInput(form);
      const isEdit = !!form.id;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: isEdit ? UPDATE_EMERGENCY : CREATE_EMERGENCY, variables: { input: isEdit ? { ...input, id: form.id } : input } });
      toast.success(isEdit ? "Contacto actualizado" : "Contacto creado");
      closeForm();
      void load();
    } catch {
      toast.error("No se pudo guardar el contacto. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(e: EmergencyContact) {
    if (!confirm(`¿Eliminar «${e.nombre}»? Esta acción no se puede deshacer.`)) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: DELETE_EMERGENCY, variables: { input: { id: e.id } } });
      setAll((prev) => prev.filter((x) => x.id !== e.id));
      toast.success("Contacto eliminado");
    } catch {
      toast.error("No se pudo eliminar el contacto. Inténtalo de nuevo.");
    }
  }

  const iconBtn = (bg: string, color: string): React.CSSProperties => ({ padding: "6px 10px", background: bg, border: "none", borderRadius: 6, cursor: "pointer", color });
  const emptyMsg = loading ? "Cargando..." : "No hay contactos de emergencia para este filtro.";

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div><div style={filterLabel}>Destino</div>
            <select style={selectStyle} value={destId} onChange={(e) => { setDestId(e.target.value); setZona(""); }}>
              <option value="">Todos ({all.length})</option>
              {destinations.map((d) => <option key={d.id} value={d.id}>{d.nombre} ({countByDest[d.id] ?? 0})</option>)}
            </select></div>
          <div><div style={filterLabel}>Zona</div>
            <select style={selectStyle} value={zona} onChange={(e) => setZona(e.target.value)}>
              <option value="">Todas ({inDest.length})</option>
              <option value="__todo__">{SIN_ZONA_LABEL} ({inDest.filter((e) => zonaOf(e) === "").length})</option>
              {zonas.map((z) => <option key={z} value={z}>{z} ({inDest.filter((e) => zonaOf(e) === z).length})</option>)}
            </select></div>
          <div><div style={filterLabel}>Tipo</div>
            <select style={selectStyle} value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="">Todos ({inZone.length})</option>
              {EMERGENCY_TIPOS.map((t) => <option key={t} value={t}>{EMERGENCY_TIPO_LABEL[t]} ({tipoCount(t)})</option>)}
            </select></div>
        </div>
        {canWrite && (
          <button onClick={() => openForm(emptyEmergencyForm(destId))}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}>
            <Plus size={16} /> Nuevo contacto
          </button>
        )}
      </div>

      <SearchBar value={search} onChange={setSearch} placeholder="Buscar por nombre, teléfono, dirección o zona..." />

      <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#F2E5C8" }}>{["Nombre", "Tipo", "Teléfono", "Zona", "Dirección", "Acciones"].map((h) => <th key={h} style={th}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={6} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>{emptyMsg}</td></tr>
            ) : filtered.map((e, i) => {
              const b = e.tipo ? EMERGENCY_TIPO_BADGE[e.tipo] : null;
              return (
                <tr key={e.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                  <td style={{ ...td, fontWeight: 600, color: "#064E3B" }}>
                    {e.nombre}
                    {!destId && <div style={{ fontWeight: 400, fontSize: 12, color: "#5a7566" }}>{destName(e.destinoId)}</div>}
                  </td>
                  <td style={td}>{b && e.tipo ? <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: b.bg, color: b.color }}>{EMERGENCY_TIPO_LABEL[e.tipo]}</span> : "—"}</td>
                  <td style={td}>{e.telefono
                    ? <a href={telHref(e.telefono)} style={{ color: "#009D91", fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 5 }}><Phone size={13} strokeWidth={2} />{e.telefono}</a>
                    : "—"}</td>
                  <td style={td}>{zonaOf(e) || SIN_ZONA_LABEL}</td>
                  <td style={{ ...td, maxWidth: 280 }}>{e.direccion || "—"}</td>
                  <td style={td}>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button onClick={() => setDetail(e)} title="Ver detalle" aria-label={`Ver detalle de ${e.nombre}`}
                        style={{ ...iconBtn("#F2E5C8", "#064E3B"), display: "flex", alignItems: "center", gap: 6, fontWeight: 600, fontSize: 12 }}><Eye size={14} /> Detalle</button>
                      {canWrite && (<>
                        <button onClick={() => openForm(emergencyToForm(e))} title="Editar" aria-label={`Editar ${e.nombre}`} style={iconBtn("#F2E5C8", "#064E3B")}><Edit2 size={14} /></button>
                        <button onClick={() => void handleDelete(e)} title="Eliminar" aria-label={`Eliminar ${e.nombre}`} style={iconBtn("#fee2e2", "#dc2626")}><Trash2 size={14} /></button>
                      </>)}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <SlideOver open={!!detail} onClose={() => setDetail(null)} title="Detalle del contacto" width={540}>
        {detail && <EmergencyDetail key={detail.id} item={detail} destinoNombre={destName(detail.destinoId)} />}
      </SlideOver>

      <SlideOver open={formOpen} onClose={closeForm} title={form.id ? "Editar contacto de emergencia" : "Nuevo contacto de emergencia"} width={540}>
        <EmergencyFormPanel form={form} errors={errors} destinations={destinations} zonas={zonas} saving={saving} isEdit={!!form.id}
          onChange={setField} onSave={() => void handleSave()} onCancel={closeForm} />
      </SlideOver>
    </div>
  );
}
