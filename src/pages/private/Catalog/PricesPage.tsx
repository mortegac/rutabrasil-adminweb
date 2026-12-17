import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import ActivityDescription from "./ActivityDescription";
import type { Activity, Place, PriceEntry, Temporada } from "../../../types/schema";
import { Plus, Edit2, Trash2, ArrowLeft, Eye } from "lucide-react";
import PriceDetail from "./detail/PriceDetail";
import SlideOver from "../../../components/ui/SlideOver";
import { usePermissions } from "../../../hooks/usePermissions";
import { inputStyle, labelStyle, fieldRow, TEMPORADA_BADGE, brl, PLACE_EXTRA_FIELDS } from "./catalogShared";

// ─── GraphQL ────────────────────────────────────────────────────────────────

const GET_ACTIVITY = `
  query GetActivity($id: ID!) {
    getActivity(id: $id) {
      id nombre tipo descripcion place { id nombre tipo zona lat lon descripcion horario costoAccesoBRL ${PLACE_EXTRA_FIELDS} destino { nombre } }
    }
  }
`;

// GSI pricesByActivity (sort key fechaInicio): indexada y ordenada
const LIST_PRICES = `
  query PricesByActivity($activityId: ID!) {
    pricesByActivity(activityId: $activityId, limit: 500, sortDirection: ASC) {
      items {
        id activityId fechaInicio fechaFin temporada precioBRL
        precioReducidoBRL diasGratis descuentos notas
      }
    }
  }
`;

const CREATE_PRICE = `
  mutation CreatePriceEntry($input: CreatePriceEntryInput!) {
    createPriceEntry(input: $input) { id }
  }
`;

const UPDATE_PRICE = `
  mutation UpdatePriceEntry($input: UpdatePriceEntryInput!) {
    updatePriceEntry(input: $input) { id }
  }
`;

const DELETE_PRICE = `
  mutation DeletePriceEntry($input: DeletePriceEntryInput!) {
    deletePriceEntry(input: $input) { id }
  }
`;

// ─── Form ────────────────────────────────────────────────────────────────────

interface PriceForm {
  id: string;
  fechaInicio: string;
  fechaFin: string;
  temporada: Temporada | "";
  precioBRL: string;
  precioReducidoBRL: string;
  diasGratis: string;
  descuentos: string;
  notas: string;
}

function emptyForm(): PriceForm {
  return { id: "", fechaInicio: "", fechaFin: "", temporada: "", precioBRL: "", precioReducidoBRL: "", diasGratis: "", descuentos: "", notas: "" };
}

function toForm(p: PriceEntry): PriceForm {
  return {
    id: p.id,
    fechaInicio: p.fechaInicio ?? "",
    fechaFin: p.fechaFin ?? "",
    temporada: (p.temporada as Temporada) ?? "",
    precioBRL: p.precioBRL != null ? String(p.precioBRL) : "",
    precioReducidoBRL: p.precioReducidoBRL != null ? String(p.precioReducidoBRL) : "",
    diasGratis: p.diasGratis ?? "",
    descuentos: p.descuentos ?? "",
    notas: p.notas ?? "",
  };
}

type ActivityWithPlace = Activity & { place?: Place & { destino?: { nombre: string } } };

// ─── Component ───────────────────────────────────────────────────────────────

export default function PricesPage() {
  const { activityId = "" } = useParams();
  const { canWrite } = usePermissions();

  const [activity, setActivity] = useState<ActivityWithPlace | null>(null);
  const [items, setItems] = useState<PriceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [detailPrice, setDetailPrice] = useState<PriceEntry | null>(null);
  const [slideOpen, setSlideOpen] = useState(false);
  const [form, setForm] = useState<PriceForm>(emptyForm());
  const isEdit = !!form.id;

  async function load() {
    setLoading(true);
    try {
      const [aRes, pRes] = await Promise.all([
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (client as any).graphql({ query: GET_ACTIVITY, variables: { id: activityId } }),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (client as any).graphql({ query: LIST_PRICES, variables: { activityId } }),
      ]);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setActivity((aRes as any).data?.getActivity ?? null);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const list: PriceEntry[] = (pRes as any).data?.pricesByActivity?.items ?? [];
      list.sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));
      setItems(list);
    } catch {
      toast.error("Error cargando precios");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [activityId]);

  function setField<K extends keyof PriceForm>(key: K, val: PriceForm[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  function handleClose() {
    setSlideOpen(false);
    setForm(emptyForm());
  }

  async function handleSave() {
    if (!form.fechaInicio) { toast.error("La fecha de inicio es obligatoria"); return; }
    if (form.precioBRL === "" || Number.isNaN(Number(form.precioBRL))) { toast.error("Precio BRL inválido"); return; }
    if (form.fechaFin && form.fechaFin < form.fechaInicio) { toast.error("La fecha fin no puede ser anterior al inicio"); return; }
    setSaving(true);
    try {
      const input: Record<string, unknown> = {
        activityId,
        fechaInicio: form.fechaInicio,
        fechaFin: form.fechaFin || null,
        temporada: form.temporada || null,
        precioBRL: Number(form.precioBRL),
        precioReducidoBRL: form.precioReducidoBRL !== "" ? Number(form.precioReducidoBRL) : null,
        diasGratis: form.diasGratis || null,
        descuentos: form.descuentos || null,
        notas: form.notas || null,
      };
      if (isEdit) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: UPDATE_PRICE, variables: { input: { ...input, id: form.id } } });
        toast.success("Precio actualizado");
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: CREATE_PRICE, variables: { input } });
        toast.success("Precio creado");
      }
      handleClose();
      void load();
    } catch {
      toast.error("Error guardando precio");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar este registro de precio?")) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: DELETE_PRICE, variables: { input: { id } } });
      setItems((prev) => prev.filter((p) => p.id !== id));
      toast.success("Precio eliminado");
    } catch {
      toast.error("Error eliminando precio");
    }
  }

  const backTo = activity?.place?.id ? `/panel/catalogo/${activity.place.id}/actividades` : "/panel/catalogo";

  return (
    <div>
      <Link to={backTo} style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#009D91", fontSize: 13, fontWeight: 600, textDecoration: "none", marginBottom: 12 }}>
        <ArrowLeft size={14} /> {activity?.place?.nombre ?? "Actividades"}{activity?.place?.destino?.nombre ? ` · ${activity.place.destino.nombre}` : ""}
      </Link>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>
            Precios · {activity?.nombre ?? "..."}
          </h1>
          <ActivityDescription text={activity?.descripcion} maxWidth={640} />
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>
            {items.length} registros por fecha y temporada, en reales brasileños (BRL)
          </p>
        </div>
        {canWrite && (
          <button
            onClick={() => { setForm(emptyForm()); setSlideOpen(true); }}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}
          >
            <Plus size={16} /> Nuevo precio
          </button>
        )}
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>Cargando...</div>
      ) : (
        <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#F2E5C8" }}>
                {["Vigencia", "Temporada", "Precio", "Reducido", "Días gratis / descuentos", "Acciones"].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={6} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>Sin precios registrados. Crea el primero.</td></tr>
              ) : items.map((p, i) => {
                const badge = p.temporada ? TEMPORADA_BADGE[p.temporada] : null;
                return (
                  <tr key={p.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                    <td style={{ padding: "12px 16px", color: "#064E3B", fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" }}>
                      {p.fechaInicio}{p.fechaFin ? ` → ${p.fechaFin}` : " → ∞"}
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      {badge ? <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: badge.bg, color: badge.color }}>{p.temporada}</span> : "—"}
                    </td>
                    <td style={{ padding: "12px 16px", fontWeight: 700, color: "#064E3B" }}>{brl(p.precioBRL)}</td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{brl(p.precioReducidoBRL)}</td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 13, maxWidth: 320 }}>
                      {p.diasGratis && p.diasGratis !== "ninguno" && <div>{p.diasGratis}</div>}
                      {p.descuentos && p.descuentos !== "ninguno" && <div>{p.descuentos}</div>}
                      {(!p.diasGratis || p.diasGratis === "ninguno") && (!p.descuentos || p.descuentos === "ninguno") && "—"}
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button onClick={() => setDetailPrice(p)} title="Ver detalle" aria-label="Ver detalle del precio" style={{ padding: "6px 10px", background: "#e6f4f3", border: "none", borderRadius: 6, cursor: "pointer", color: "#009D91" }}><Eye size={14} /></button>
                        {canWrite && (<>
                          <button onClick={() => { setForm(toForm(p)); setSlideOpen(true); }} style={{ padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B" }}><Edit2 size={14} /></button>
                          <button onClick={() => void handleDelete(p.id)} style={{ padding: "6px 10px", background: "#fee2e2", border: "none", borderRadius: 6, cursor: "pointer", color: "#dc2626" }}><Trash2 size={14} /></button>
                        </>)}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <SlideOver open={!!detailPrice} onClose={() => setDetailPrice(null)} title="Detalle del precio" width={540}>
        {detailPrice && <PriceDetail key={detailPrice.id} price={detailPrice} activity={activity} place={activity?.place} destinoNombre={activity?.place?.destino?.nombre} />}
      </SlideOver>

      <SlideOver open={slideOpen} onClose={handleClose} title={isEdit ? "Editar precio" : "Nuevo precio"} width={540}>
        <div>
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Fecha inicio *</label>
              <input style={inputStyle} type="date" value={form.fechaInicio} onChange={(e) => setField("fechaInicio", e.target.value)} />
            </div>
            <div>
              <label style={labelStyle}>Fecha fin</label>
              <input style={inputStyle} type="date" value={form.fechaFin} onChange={(e) => setField("fechaFin", e.target.value)} />
            </div>
          </div>
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Temporada</label>
              <select style={inputStyle} value={form.temporada} onChange={(e) => setField("temporada", e.target.value as Temporada | "")}>
                <option value="">— Seleccionar —</option>
                <option value="BAJA">BAJA</option>
                <option value="ALTA">ALTA</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Precio (R$) *</label>
              <input style={inputStyle} type="number" min={0} step="0.01" value={form.precioBRL} onChange={(e) => setField("precioBRL", e.target.value)} />
            </div>
          </div>
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Precio reducido (R$)</label>
              <input style={inputStyle} type="number" min={0} step="0.01" value={form.precioReducidoBRL} onChange={(e) => setField("precioReducidoBRL", e.target.value)} placeholder="Media entrada" />
            </div>
            <div>
              <label style={labelStyle}>Días gratis</label>
              <input style={inputStyle} value={form.diasGratis} onChange={(e) => setField("diasGratis", e.target.value)} placeholder="Martes gratis" />
            </div>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Descuentos</label>
            <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 50 }} value={form.descuentos} onChange={(e) => setField("descuentos", e.target.value)} placeholder="Media entrada estudiantes y +60" />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Notas</label>
            <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 50 }} value={form.notas} onChange={(e) => setField("notas", e.target.value)} />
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
