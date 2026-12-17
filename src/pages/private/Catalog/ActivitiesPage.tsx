import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import ActivityDescription from "./ActivityDescription";
import type { Activity, ActivityTipo, Place, PriceEntry } from "../../../types/schema";
import { Plus, Edit2, Trash2, Tags, ArrowLeft, Eye } from "lucide-react";
import ActivityDetail from "./detail/ActivityDetail";
import SlideOver from "../../../components/ui/SlideOver";
import SearchBar from "../../../components/ui/SearchBar";
import { usePermissions } from "../../../hooks/usePermissions";
import { inputStyle, labelStyle, selectStyle, fieldRow, TIPO_ACTIVITY_BADGE, TEMPORADA_BADGE, brl, PLACE_EXTRA_FIELDS, ACTIVITY_EXTRA_FIELDS } from "./catalogShared";

// ─── GraphQL ────────────────────────────────────────────────────────────────

const GET_PLACE = `
  query GetPlace($id: ID!) {
    getPlace(id: $id) { id destinoId nombre tipo zona lat lon descripcion horario costoAccesoBRL ${PLACE_EXTRA_FIELDS} destino { id nombre } }
  }
`;

// GSI activitiesByPlace: consulta indexada, sin scan
const LIST_ACTIVITIES = `
  query ActivitiesByPlace($placeId: ID!) {
    activitiesByPlace(placeId: $placeId, limit: 500) {
      items { id placeId nombre tipo descripcion duracion notas ${ACTIVITY_EXTRA_FIELDS} }
    }
  }
`;

// GSI pricesByActivity: consulta indexada por actividad, ordenada por fechaInicio
const LIST_PRICES = `
  query PricesByActivity($activityId: ID!) {
    pricesByActivity(activityId: $activityId, sortDirection: ASC, limit: 100) {
      items { id activityId fechaInicio fechaFin temporada precioBRL precioReducidoBRL diasGratis descuentos notas }
    }
  }
`;

const CREATE_ACTIVITY = `
  mutation CreateActivity($input: CreateActivityInput!) {
    createActivity(input: $input) { id }
  }
`;

const UPDATE_ACTIVITY = `
  mutation UpdateActivity($input: UpdateActivityInput!) {
    updateActivity(input: $input) { id }
  }
`;

const DELETE_ACTIVITY = `
  mutation DeleteActivity($input: DeleteActivityInput!) {
    deleteActivity(input: $input) { id }
  }
`;

const TIPOS: ActivityTipo[] = ["ENTRADA", "TOUR", "AVENTURA", "GASTRONOMIA", "EVENTO"];

// ─── Form ────────────────────────────────────────────────────────────────────

interface ActForm {
  id: string;
  nombre: string;
  tipo: ActivityTipo | "";
  descripcion: string;
  duracion: string;
  notas: string;
}

function emptyForm(): ActForm {
  return { id: "", nombre: "", tipo: "", descripcion: "", duracion: "", notas: "" };
}

function toForm(a: Activity): ActForm {
  return {
    id: a.id,
    nombre: a.nombre ?? "",
    tipo: (a.tipo as ActivityTipo) ?? "",
    descripcion: a.descripcion ?? "",
    duracion: a.duracion ?? "",
    notas: a.notas ?? "",
  };
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function ActivitiesPage() {
  const { placeId = "" } = useParams();
  const navigate = useNavigate();
  // Drawer de detalle de precios (patrón detail-slideover de FLEVE)
  const [detailAct, setDetailAct] = useState<Activity | null>(null);
  const [priceDetail, setPriceDetail] = useState<Activity | null>(null);
  const [prices, setPrices] = useState<PriceEntry[]>([]);
  const [pricesLoading, setPricesLoading] = useState(false);

  async function openPrices(a: Activity) {
    setPriceDetail(a);
    setPricesLoading(true);
    setPrices([]);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await (client as any).graphql({ query: LIST_PRICES, variables: { activityId: a.id } });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setPrices((res as any).data?.pricesByActivity?.items ?? []);
    } catch {
      toast.error("Error cargando los precios de la actividad");
    } finally {
      setPricesLoading(false);
    }
  }
  const { canWrite } = usePermissions();

  const [place, setPlace] = useState<(Place & { destino?: { nombre: string } }) | null>(null);
  const [items, setItems] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [slideOpen, setSlideOpen] = useState(false);
  const [form, setForm] = useState<ActForm>(emptyForm());
  const isEdit = !!form.id;

  const [search, setSearch] = useState("");
  const [filterTipo, setFilterTipo] = useState("");

  async function load() {
    setLoading(true);
    try {
      const [pRes, aRes] = await Promise.all([
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (client as any).graphql({ query: GET_PLACE, variables: { id: placeId } }),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (client as any).graphql({ query: LIST_ACTIVITIES, variables: { placeId } }),
      ]);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setPlace((pRes as any).data?.getPlace ?? null);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const list: Activity[] = (aRes as any).data?.activitiesByPlace?.items ?? [];
      list.sort((a, b) => a.nombre.localeCompare(b.nombre));
      setItems(list);
    } catch {
      toast.error("Error cargando actividades");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [placeId]);

  function setField<K extends keyof ActForm>(key: K, val: ActForm[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  function handleClose() {
    setSlideOpen(false);
    setForm(emptyForm());
  }

  async function handleSave() {
    if (!form.nombre.trim()) { toast.error("El nombre es obligatorio"); return; }
    setSaving(true);
    try {
      const input: Record<string, unknown> = {
        placeId,
        nombre: form.nombre,
        tipo: form.tipo || null,
        descripcion: form.descripcion || null,
        duracion: form.duracion || null,
        notas: form.notas || null,
      };
      if (isEdit) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: UPDATE_ACTIVITY, variables: { input: { ...input, id: form.id } } });
        toast.success("Actividad actualizada");
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: CREATE_ACTIVITY, variables: { input } });
        toast.success("Actividad creada");
      }
      handleClose();
      void load();
    } catch {
      toast.error("Error guardando actividad");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta actividad y dejar sus precios huérfanos?")) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: DELETE_ACTIVITY, variables: { input: { id } } });
      setItems((prev) => prev.filter((a) => a.id !== id));
      toast.success("Actividad eliminada");
    } catch {
      toast.error("Error eliminando actividad");
    }
  }

  const filtered = items.filter((a) => {
    const q = search.toLowerCase();
    const matchSearch = !q || a.nombre.toLowerCase().includes(q);
    const matchTipo = !filterTipo || a.tipo === filterTipo;
    return matchSearch && matchTipo;
  });

  return (
    <div>
      {/* Breadcrumb + header */}
      <Link to="/panel/catalogo" style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#009D91", fontSize: 13, fontWeight: 600, textDecoration: "none", marginBottom: 12 }}>
        <ArrowLeft size={14} /> Lugares{place?.destino?.nombre ? ` · ${place.destino.nombre}` : ""}
      </Link>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>
            Actividades · {place?.nombre ?? "..."}
          </h1>
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>
            {items.length} actividades, tours y experiencias
          </p>
        </div>
        {canWrite && (
          <button
            onClick={() => { setForm(emptyForm()); setSlideOpen(true); }}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}
          >
            <Plus size={16} /> Nueva actividad
          </button>
        )}
      </div>

      <SearchBar value={search} onChange={setSearch} placeholder="Buscar actividad...">
        <select value={filterTipo} onChange={(e) => setFilterTipo(e.target.value)} style={selectStyle}>
          <option value="">Todos los tipos</option>
          {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </SearchBar>

      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>Cargando...</div>
      ) : (
        <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#F2E5C8" }}>
                {["Nombre", "Tipo", "Duración", "Acciones"].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={4} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>Sin actividades. Crea la primera.</td></tr>
              ) : filtered.map((a, i) => {
                const badge = a.tipo ? TIPO_ACTIVITY_BADGE[a.tipo] : null;
                return (
                  <tr key={a.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                    <td style={{ padding: "12px 16px", fontWeight: 600, color: "#064E3B" }}>
                      {a.nombre}
                      <ActivityDescription text={a.descripcion} maxWidth={420} />
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      {badge ? <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: badge.bg, color: badge.color }}>{a.tipo}</span> : "—"}
                    </td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{a.duracion ?? "—"}</td>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          onClick={() => setDetailAct(a)}
                          title="Ver detalle" aria-label={`Ver detalle de ${a.nombre}`}
                          style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B", fontWeight: 600, fontSize: 12 }}
                        >
                          <Eye size={14} /> Detalle
                        </button>
                        <button
                          onClick={() => void openPrices(a)}
                          title="Precios por temporada"
                          style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", background: "#e6f4f3", border: "none", borderRadius: 6, cursor: "pointer", color: "#009D91", fontWeight: 600, fontSize: 12 }}
                        >
                          <Tags size={14} /> Precios
                        </button>
                        {canWrite && (
                          <>
                            <button onClick={() => { setForm(toForm(a)); setSlideOpen(true); }} style={{ padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B" }}><Edit2 size={14} /></button>
                            <button onClick={() => void handleDelete(a.id)} style={{ padding: "6px 10px", background: "#fee2e2", border: "none", borderRadius: 6, cursor: "pointer", color: "#dc2626" }}><Trash2 size={14} /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <SlideOver open={!!detailAct} onClose={() => setDetailAct(null)} title="Detalle de la actividad" width={540}>
        {detailAct && <ActivityDetail key={detailAct.id} activity={detailAct} place={place} destinoNombre={place?.destino?.nombre} />}
      </SlideOver>

      {/* Detalle de precios (drawer estilo FLEVE: header con pills, montos y secciones) */}
      <SlideOver open={!!priceDetail} onClose={() => setPriceDetail(null)} title="Precios por temporada" width={520}>
        {priceDetail && (() => {
          const badge = priceDetail.tipo ? TIPO_ACTIVITY_BADGE[priceDetail.tipo] : null;
          const hoy = new Date().toISOString().slice(0, 10);
          const rango = (p: PriceEntry) =>
            `${p.fechaInicio}${p.fechaFin ? ` → ${p.fechaFin}` : " → sin término"}`;
          return (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {/* Header de la actividad */}
              <div style={{ borderBottom: "1px solid #F2E5C8", paddingBottom: 12 }}>
                <div style={{ fontWeight: 700, color: "#064E3B", fontSize: 16 }}>{priceDetail.nombre}</div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6, flexWrap: "wrap" }}>
                  {badge && <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700, background: badge.bg, color: badge.color }}>{priceDetail.tipo}</span>}
                  {priceDetail.duracion && <span style={{ fontSize: 12, color: "#5a7566" }}>⏱ {priceDetail.duracion}</span>}
                </div>
              </div>

              {pricesLoading ? (
                <div style={{ textAlign: "center", padding: 32, color: "#5a7566" }}>Cargando precios…</div>
              ) : prices.length === 0 ? (
                <div style={{ textAlign: "center", padding: 32, color: "#5a7566" }}>
                  Esta actividad todavía no tiene precios registrados.
                </div>
              ) : prices.map((p) => {
                const tb = p.temporada ? TEMPORADA_BADGE[p.temporada] : null;
                const vencido = !!p.fechaFin && p.fechaFin < hoy;
                return (
                  <div key={p.id} style={{ border: "1px solid #F2E5C8", borderRadius: 12, padding: 16, background: "#fffdf8" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        {tb && <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700, background: tb.bg, color: tb.color }}>{p.temporada}</span>}
                        <span style={{ fontSize: 12, color: "#5a7566", fontFamily: "monospace" }}>{rango(p)}</span>
                      </span>
                      <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700, background: vencido ? "#fee2e2" : "#dcfce7", color: vencido ? "#dc2626" : "#15803d" }}>
                        {vencido ? "Vencido" : "Vigente"}
                      </span>
                    </div>
                    {/* Bloque de monto */}
                    <div style={{ display: "flex", alignItems: "baseline", gap: 10, margin: "4px 0 10px" }}>
                      <span style={{ fontSize: 26, fontWeight: 750, color: "#064E3B", letterSpacing: -0.5 }}>
                        {p.precioBRL === 0 ? "GRATIS" : brl(p.precioBRL)}
                      </span>
                      {p.precioReducidoBRL != null && p.precioReducidoBRL > 0 && (
                        <span style={{ fontSize: 13, color: "#5a7566" }}>reducido {brl(p.precioReducidoBRL)}</span>
                      )}
                    </div>
                    {/* Secciones clave-valor */}
                    {[["Días gratis o rebajados", p.diasGratis], ["Descuentos", p.descuentos], ["Notas", p.notas]]
                      .filter(([, v]) => v && v !== "ninguno")
                      .map(([k, v]) => (
                        <div key={k as string} style={{ borderTop: "1px solid #F2E5C8", padding: "7px 0 0", marginTop: 7 }}>
                          <div style={{ fontSize: 11, color: "#71837a", textTransform: "uppercase", letterSpacing: 0.5 }}>{k}</div>
                          <div style={{ fontSize: 13, color: "#18372e", marginTop: 2 }}>{v}</div>
                        </div>
                      ))}
                  </div>
                );
              })}

              {/* Footer de acciones */}
              <div style={{ display: "flex", gap: 12, marginTop: 4 }}>
                <button onClick={() => setPriceDetail(null)}
                  style={{ flex: 1, padding: "10px 18px", background: "white", color: "#064E3B", border: "1px solid #e8e4da", borderRadius: 8, cursor: "pointer", fontWeight: 600 }}>
                  Cerrar
                </button>
                {canWrite && (
                  <button onClick={() => navigate(`/panel/catalogo/actividades/${priceDetail.id}/precios`)}
                    style={{ flex: 1, padding: "10px 18px", background: "#064E3B", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700 }}>
                    Gestionar precios
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </SlideOver>

      <SlideOver open={slideOpen} onClose={handleClose} title={isEdit ? "Editar actividad" : "Nueva actividad"} width={540}>
        <div>
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Nombre *</label>
              <input style={inputStyle} value={form.nombre} onChange={(e) => setField("nombre", e.target.value)} placeholder="Entrada Bondinho" />
            </div>
            <div>
              <label style={labelStyle}>Tipo</label>
              <select style={inputStyle} value={form.tipo} onChange={(e) => setField("tipo", e.target.value as ActivityTipo | "")}>
                <option value="">— Seleccionar —</option>
                {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Descripción</label>
            <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 70 }} value={form.descripcion} onChange={(e) => setField("descripcion", e.target.value)} />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Duración</label>
            <input style={inputStyle} value={form.duracion} onChange={(e) => setField("duracion", e.target.value)} placeholder="2-3 horas" />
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
