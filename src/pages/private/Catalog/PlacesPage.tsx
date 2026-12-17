import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import type { Destination, Place, PlaceTipo } from "../../../types/schema";
import { Plus, Edit2, Trash2, ListTree, Eye } from "lucide-react";
import PlaceDetail from "./detail/PlaceDetail";
import SlideOver from "../../../components/ui/SlideOver";
import SearchBar from "../../../components/ui/SearchBar";
import { usePermissions } from "../../../hooks/usePermissions";
import BrazilMap from "./BrazilMap";
import DestinationCityMap from "./DestinationCityMap";
import StatsTab from "./StatsTab";
import EmergenciasTab from "./emergency/EmergenciasTab";
import { inputStyle, labelStyle, selectStyle, fieldRow, TIPO_PLACE_BADGE, PLACE_EXTRA_FIELDS } from "./catalogShared";

// ─── GraphQL ────────────────────────────────────────────────────────────────

const LIST_DESTINATIONS = `
  query ListDestinations {
    listDestinations(limit: 200) { items { id nombre slug lat lon macroregion } }
  }
`;

// GSI placesByDestino: consulta indexada, sin scan
const LIST_PLACES = /* GraphQL */ `
  query PlacesByDestino($destinoId: ID!) {
    placesByDestino(destinoId: $destinoId, limit: 500) {
      items {
        id destinoId nombre tipo zona lat lon descripcion destacado
        costoAccesoBRL horario notas orden ${PLACE_EXTRA_FIELDS}
      }
    }
  }
`;

const CREATE_PLACE = `
  mutation CreatePlace($input: CreatePlaceInput!) {
    createPlace(input: $input) { id }
  }
`;

const UPDATE_PLACE = `
  mutation UpdatePlace($input: UpdatePlaceInput!) {
    updatePlace(input: $input) { id }
  }
`;

const DELETE_PLACE = `
  mutation DeletePlace($input: DeletePlaceInput!) {
    deletePlace(input: $input) { id }
  }
`;

const TIPOS: PlaceTipo[] = ["PLAYA", "SECTOR", "MUSEO", "ATRACCION", "PARQUE"];

// ─── Form ────────────────────────────────────────────────────────────────────

interface PlaceForm {
  id: string;
  nombre: string;
  tipo: PlaceTipo | "";
  zona: string;
  lat: string;
  lon: string;
  descripcion: string;
  destacado: string;
  costoAccesoBRL: string;
  horario: string;
  notas: string;
  orden: string;
}

function emptyForm(): PlaceForm {
  return { id: "", nombre: "", tipo: "", zona: "", lat: "", lon: "", descripcion: "", destacado: "", costoAccesoBRL: "", horario: "", notas: "", orden: "" };
}

function toForm(p: Place): PlaceForm {
  return {
    id: p.id,
    nombre: p.nombre ?? "",
    tipo: (p.tipo as PlaceTipo) ?? "",
    zona: p.zona ?? "",
    lat: p.lat != null ? String(p.lat) : "",
    lon: p.lon != null ? String(p.lon) : "",
    descripcion: p.descripcion ?? "",
    destacado: p.destacado ?? "",
    costoAccesoBRL: p.costoAccesoBRL != null ? String(p.costoAccesoBRL) : "",
    horario: p.horario ?? "",
    notas: p.notas ?? "",
    orden: p.orden != null ? String(p.orden) : "",
  };
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function PlacesPage() {
  const navigate = useNavigate();
  const { canWrite } = usePermissions();

  const [destinations, setDestinations] = useState<Destination[]>([]);
  // Destino resaltado en el tab Mapa (muestra su mapa de ciudad a la derecha)
  const [mapDetailId, setMapDetailId] = useState<string>("");
  const [destinoId, setDestinoId] = useState("");
  const [items, setItems] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [detailPlace, setDetailPlace] = useState<Place | null>(null);
  const [slideOpen, setSlideOpen] = useState(false);
  const [form, setForm] = useState<PlaceForm>(emptyForm());
  const isEdit = !!form.id;
  const [tab, setTab] = useState<"catalogo" | "mapa" | "stats" | "emergencias">("stats");

  const [search, setSearch] = useState("");
  const [filterTipo, setFilterTipo] = useState("");

  useEffect(() => {
    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const res = await (client as any).graphql({ query: LIST_DESTINATIONS });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const dests: Destination[] = (res as any).data?.listDestinations?.items ?? [];
        dests.sort((a, b) => a.nombre.localeCompare(b.nombre));
        setDestinations(dests);
        const rio = dests.find((d) => d.slug === "rio-de-janeiro");
        setDestinoId(rio?.id ?? dests[0]?.id ?? "");
      } catch {
        toast.error("Error cargando destinos");
        setLoading(false);
      }
    })();
  }, []);

  async function load(dId: string) {
    if (!dId) { setItems([]); setLoading(false); return; }
    setLoading(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await (client as any).graphql({ query: LIST_PLACES, variables: { destinoId: dId } });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const list: Place[] = (res as any).data?.placesByDestino?.items ?? [];
      list.sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999) || a.nombre.localeCompare(b.nombre));
      setItems(list);
    } catch {
      toast.error("Error cargando lugares");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(destinoId); }, [destinoId]);

  function setField<K extends keyof PlaceForm>(key: K, val: PlaceForm[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  function handleClose() {
    setSlideOpen(false);
    setForm(emptyForm());
  }

  async function handleSave() {
    if (!form.nombre.trim()) { toast.error("El nombre es obligatorio"); return; }
    if (!destinoId) { toast.error("Selecciona un destino"); return; }
    if (form.lat === "" || form.lon === "") { toast.error("Latitud y longitud son obligatorias para ubicar el lugar en el mapa"); return; }
    if (Math.abs(Number(form.lat)) > 90 || Math.abs(Number(form.lon)) > 180) { toast.error("Coordenadas fuera de rango: latitud -90 a 90, longitud -180 a 180"); return; }
    setSaving(true);
    try {
      const input: Record<string, unknown> = {
        destinoId,
        nombre: form.nombre,
        tipo: form.tipo || null,
        zona: form.zona || null,
        lat: form.lat !== "" ? Number(form.lat) : null,
        lon: form.lon !== "" ? Number(form.lon) : null,
        descripcion: form.descripcion || null,
        destacado: form.destacado || null,
        costoAccesoBRL: form.costoAccesoBRL !== "" ? Number(form.costoAccesoBRL) : null,
        horario: form.horario || null,
        notas: form.notas || null,
        orden: form.orden !== "" ? Number(form.orden) : null,
      };
      if (isEdit) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: UPDATE_PLACE, variables: { input: { ...input, id: form.id } } });
        toast.success("Lugar actualizado");
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (client as any).graphql({ query: CREATE_PLACE, variables: { input } });
        toast.success("Lugar creado");
      }
      handleClose();
      void load(destinoId);
    } catch {
      toast.error("Error guardando lugar");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar este lugar? Sus actividades quedarán huérfanas.")) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: DELETE_PLACE, variables: { input: { id } } });
      setItems((prev) => prev.filter((p) => p.id !== id));
      toast.success("Lugar eliminado");
    } catch {
      toast.error("Error eliminando lugar");
    }
  }

  const filtered = items.filter((p) => {
    const q = search.toLowerCase();
    const matchSearch = !q || p.nombre.toLowerCase().includes(q) || (p.zona ?? "").toLowerCase().includes(q);
    const matchTipo = !filterTipo || p.tipo === filterTipo;
    return matchSearch && matchTipo;
  });

  const destinoNombre = destinations.find((d) => d.id === destinoId)?.nombre ?? "";

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Catálogo · Lugares</h1>
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>
            {items.length} lugares en {destinoNombre || "—"} · playas, sectores, museos y atracciones
          </p>
        </div>
        {canWrite && (
          <button
            onClick={() => { setForm(emptyForm()); setSlideOpen(true); }}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}
          >
            <Plus size={16} /> Nuevo lugar
          </button>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
        {([["stats", "Dashboard"], ["catalogo", "Catálogo de actividades"], ["mapa", "Mapa de zonas"], ["emergencias", "Emergencias"]] as const).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            style={{
              padding: "9px 18px", borderRadius: 24, border: "none", cursor: "pointer",
              fontWeight: 700, fontSize: 13,
              background: tab === k ? "#064E3B" : "#e8e4da",
              color: tab === k ? "white" : "#18372e",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "mapa" && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(380px, 1fr) minmax(420px, 1.2fr)", gap: 16, alignItems: "start" }}>
          <BrazilMap
            destinations={destinations}
            selectedId={mapDetailId ?? destinoId}
            onSelect={(id) => setMapDetailId(id)}
          />
          {(mapDetailId ?? destinoId) ? (
            <DestinationCityMap
              destinoId={mapDetailId ?? destinoId}
              destinoNombre={destinations.find((d) => d.id === (mapDetailId ?? destinoId))?.nombre ?? ""}
              onOpenCatalog={() => { setDestinoId(mapDetailId ?? destinoId); setTab("catalogo"); }}
            />
          ) : (
            <div style={{ background: "white", border: "1px dashed #c7dde8", borderRadius: 14, padding: 40, textAlign: "center", color: "#5a7566" }}>
              Selecciona un número del mapa para ver la zona con sus atractivos.
            </div>
          )}
        </div>
      )}
      {tab === "stats" && <StatsTab />}
      {tab === "emergencias" && <EmergenciasTab destinations={destinations} initialDestinoId={destinoId} />}

      {tab === "catalogo" && (<>
      {/* Search & filters */}
      <SearchBar value={search} onChange={setSearch} placeholder="Buscar por nombre o zona...">
        <select value={destinoId} onChange={(e) => setDestinoId(e.target.value)} style={selectStyle}>
          {destinations.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
        </select>
        <select value={filterTipo} onChange={(e) => setFilterTipo(e.target.value)} style={selectStyle}>
          <option value="">Todos los tipos</option>
          {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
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
                {["Nombre", "Tipo", "Zona", "Acceso", "Acciones"].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>No se encontraron lugares</td></tr>
              ) : filtered.map((p, i) => {
                const badge = p.tipo ? TIPO_PLACE_BADGE[p.tipo] : null;
                return (
                  <tr key={p.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                    <td style={{ padding: "12px 16px", fontWeight: 600, color: "#064E3B" }}>
                      {p.nombre}
                      {p.descripcion && <div style={{ fontWeight: 400, fontSize: 12, color: "#5a7566", marginTop: 2, maxWidth: 420 }}>{p.descripcion}</div>}
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      {badge ? <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: badge.bg, color: badge.color }}>{p.tipo}</span> : "—"}
                    </td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>{p.zona ?? "—"}</td>
                    <td style={{ padding: "12px 16px", color: "#5a7566", fontSize: 14 }}>
                      {p.costoAccesoBRL ? `R$ ${p.costoAccesoBRL.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "Gratis"}
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          onClick={() => setDetailPlace(p)}
                          title="Ver detalle" aria-label={`Ver detalle de ${p.nombre}`}
                          style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B", fontWeight: 600, fontSize: 12 }}
                        >
                          <Eye size={14} /> Detalle
                        </button>
                        <button
                          onClick={() => navigate(`/panel/catalogo/${p.id}/actividades`)}
                          title="Actividades y precios"
                          style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", background: "#e6f4f3", border: "none", borderRadius: 6, cursor: "pointer", color: "#009D91", fontWeight: 600, fontSize: 12 }}
                        >
                          <ListTree size={14} /> Actividades
                        </button>
                        {canWrite && (
                          <>
                            <button onClick={() => { setForm(toForm(p)); setSlideOpen(true); }} style={{ padding: "6px 10px", background: "#F2E5C8", border: "none", borderRadius: 6, cursor: "pointer", color: "#064E3B" }}><Edit2 size={14} /></button>
                            <button onClick={() => void handleDelete(p.id)} style={{ padding: "6px 10px", background: "#fee2e2", border: "none", borderRadius: 6, cursor: "pointer", color: "#dc2626" }}><Trash2 size={14} /></button>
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

      </>)}

      <SlideOver open={!!detailPlace} onClose={() => setDetailPlace(null)} title="Detalle del lugar" width={540}>
        {detailPlace && <PlaceDetail key={detailPlace.id} place={detailPlace} destinoNombre={destinoNombre} />}
      </SlideOver>

      {/* SlideOver */}
      <SlideOver open={slideOpen} onClose={handleClose} title={isEdit ? "Editar lugar" : "Nuevo lugar"} width={540}>
        <div>
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Nombre *</label>
              <input style={inputStyle} value={form.nombre} onChange={(e) => setField("nombre", e.target.value)} placeholder="Praia de Copacabana" />
            </div>
            <div>
              <label style={labelStyle}>Tipo</label>
              <select style={inputStyle} value={form.tipo} onChange={(e) => setField("tipo", e.target.value as PlaceTipo | "")}>
                <option value="">— Seleccionar —</option>
                {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Zona</label>
              <input style={inputStyle} value={form.zona} onChange={(e) => setField("zona", e.target.value)} placeholder="Zona Sur" />
            </div>
            <div>
              <label style={labelStyle}>Costo de acceso (R$)</label>
              <input style={inputStyle} type="number" min={0} step="0.01" value={form.costoAccesoBRL} onChange={(e) => setField("costoAccesoBRL", e.target.value)} placeholder="0 = gratis" />
            </div>
          </div>
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Latitud *</label>
              <input style={inputStyle} type="number" step="0.0001" value={form.lat} onChange={(e) => setField("lat", e.target.value)} placeholder="-22.9711" />
            </div>
            <div>
              <label style={labelStyle}>Longitud *</label>
              <input style={inputStyle} type="number" step="0.0001" value={form.lon} onChange={(e) => setField("lon", e.target.value)} placeholder="-43.1822" />
            </div>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Descripción</label>
            <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 70 }} value={form.descripcion} onChange={(e) => setField("descripcion", e.target.value)} />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Destacado</label>
            <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 50 }} value={form.destacado} onChange={(e) => setField("destacado", e.target.value)} placeholder="Qué lo hace especial" />
          </div>
          <div style={fieldRow}>
            <div>
              <label style={labelStyle}>Horario</label>
              <input style={inputStyle} value={form.horario} onChange={(e) => setField("horario", e.target.value)} placeholder="Mar-dom 10-18h" />
            </div>
            <div>
              <label style={labelStyle}>Orden</label>
              <input style={inputStyle} type="number" value={form.orden} onChange={(e) => setField("orden", e.target.value)} />
            </div>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Notas</label>
            <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 50 }} value={form.notas} onChange={(e) => setField("notas", e.target.value)} placeholder="Consejos prácticos" />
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
