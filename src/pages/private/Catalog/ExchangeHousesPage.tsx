import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { Plus, Edit2, MapPin, BadgeCheck, Power, ArrowLeft } from "lucide-react";
import { client } from "../../../lib/amplify-client";
import type { Destination } from "../../../types/schema";
import SlideOver from "../../../components/ui/SlideOver";
import SearchBar from "../../../components/ui/SearchBar";
import { usePermissions } from "../../../hooks/usePermissions";
import { inputStyle, labelStyle, selectStyle, fieldRow } from "./catalogShared";

const FIELDS = `id destinoId slug nombre nombreCorto zona barrio ciudad direccion lat lon horario
  telefonosJson whatsapp sitioWeb redesJson valoracion resenas monedasJson serviciosJson descripcion
  googleMapsUrl fuentesJson verificadoEn coordenadasVerificadas validado activo orden notas`;

const Q_DESTS = `query D { listDestinations(limit: 200) { items { id nombre slug } } }`;
const Q_HOUSES = `query H($destinoId: ID!) { exchangeHousesByDestino(destinoId: $destinoId, limit: 500) { items { ${FIELDS} } } }`;
const M_CREATE = `mutation C($input: CreateExchangeHouseInput!) { createExchangeHouse(input: $input) { id } }`;
const M_UPDATE = `mutation U($input: UpdateExchangeHouseInput!) { updateExchangeHouse(input: $input) { id } }`;

interface House {
  id: string; destinoId: string; slug: string; nombre: string; nombreCorto?: string | null;
  zona?: string | null; barrio?: string | null; ciudad?: string | null; direccion?: string | null;
  lat?: number | null; lon?: number | null; horario?: string | null;
  telefonosJson?: unknown; whatsapp?: string | null; sitioWeb?: string | null; redesJson?: unknown;
  valoracion?: number | null; resenas?: number | null; monedasJson?: unknown; serviciosJson?: unknown;
  descripcion?: string | null; googleMapsUrl?: string | null; fuentesJson?: unknown;
  verificadoEn?: string | null; coordenadasVerificadas?: boolean | null;
  validado?: boolean | null; activo?: boolean | null; orden?: number | null; notas?: string | null;
}

// ─── Utilidades puras ────────────────────────────────────────────────────────

/** Parsea un campo AWSJSON (string, objeto o null) sin lanzar nunca. */
function safeJson(v: unknown): unknown {
  if (v == null) return null;
  if (typeof v !== "string") return v;
  try { return JSON.parse(v); } catch { return null; }
}

/** Convierte un JSON de lista (string[] u objetos con numero/valor) a lista de textos. */
function jsonToList(v: unknown): string[] {
  let p = safeJson(v);
  if (typeof p === "string") p = safeJson(p) ?? p; // doble codificación
  if (p == null) return [];
  const arr = Array.isArray(p) ? p : typeof p === "string" ? [p] : [];
  return arr
    .map((x) => (typeof x === "string" || typeof x === "number" ? String(x)
      : x && typeof x === "object" ? String((x as Record<string, unknown>).numero ?? (x as Record<string, unknown>).telefono ?? (x as Record<string, unknown>).valor ?? "") : ""))
    .map((s) => s.trim()).filter(Boolean);
}

function splitList(s: string): string[] {
  return s.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean);
}

function phoneError(p: string): boolean {
  const digits = p.replace(/\D/g, "");
  return !/^[+\d\s().-]+$/.test(p) || digits.length < 8 || digits.length > 15;
}

function mapsUrl(h: { lat?: number | null; lon?: number | null; googleMapsUrl?: string | null }): string | null {
  if (h.lat != null && h.lon != null) return `https://www.google.com/maps?q=${h.lat},${h.lon}`;
  if (h.googleMapsUrl && /^https?:\/\//i.test(h.googleMapsUrl)) return h.googleMapsUrl;
  return null;
}

interface FormState {
  id: string; slug: string; nombre: string; nombreCorto: string; zona: string; barrio: string; ciudad: string;
  direccion: string; lat: string; lon: string; horario: string; telefonos: string; whatsapp: string;
  sitioWeb: string; googleMapsUrl: string; descripcion: string; monedas: string; servicios: string;
  orden: string; notas: string;
}
const emptyForm = (): FormState => ({
  id: "", slug: "", nombre: "", nombreCorto: "", zona: "", barrio: "", ciudad: "", direccion: "", lat: "", lon: "",
  horario: "", telefonos: "", whatsapp: "", sitioWeb: "", googleMapsUrl: "", descripcion: "", monedas: "", servicios: "",
  orden: "", notas: "",
});
const toForm = (h: House): FormState => ({
  id: h.id, slug: h.slug ?? "", nombre: h.nombre ?? "", nombreCorto: h.nombreCorto ?? "", zona: h.zona ?? "",
  barrio: h.barrio ?? "", ciudad: h.ciudad ?? "", direccion: h.direccion ?? "",
  lat: h.lat != null ? String(h.lat) : "", lon: h.lon != null ? String(h.lon) : "", horario: h.horario ?? "",
  telefonos: jsonToList(h.telefonosJson).join("\n"), whatsapp: h.whatsapp ?? "", sitioWeb: h.sitioWeb ?? "",
  googleMapsUrl: h.googleMapsUrl ?? "", descripcion: h.descripcion ?? "",
  monedas: jsonToList(h.monedasJson).join(", "), servicios: jsonToList(h.serviciosJson).join(", "),
  orden: h.orden != null ? String(h.orden) : "", notas: h.notas ?? "",
});

type Errors = Partial<Record<keyof FormState, string>>;

function validate(f: FormState): Errors {
  const e: Errors = {};
  if (!f.nombre.trim()) e.nombre = "Nombre: es obligatorio, escribe el nombre de la casa de cambio.";
  if (!f.slug.trim()) e.slug = "Slug: es obligatorio, usa minúsculas y guiones (ej. cambio-copacabana).";
  else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.slug.trim())) e.slug = "Slug: solo minúsculas, números y guiones (ej. cambio-copacabana).";
  if (f.lat.trim() !== "") {
    const n = Number(f.lat);
    if (!Number.isFinite(n) || n < -90 || n > 90) e.lat = "Latitud: debe ser un número entre -90 y 90 (ej. -22.9711).";
  }
  if (f.lon.trim() !== "") {
    const n = Number(f.lon);
    if (!Number.isFinite(n) || n < -180 || n > 180) e.lon = "Longitud: debe ser un número entre -180 y 180 (ej. -43.1822).";
  }
  if ((f.lat.trim() === "") !== (f.lon.trim() === "")) {
    const msg = "Indica latitud y longitud juntas, o deja ambas vacías.";
    if (!e.lat && f.lat.trim() === "") e.lat = `Latitud: ${msg}`;
    if (!e.lon && f.lon.trim() === "") e.lon = `Longitud: ${msg}`;
  }
  const bad = splitList(f.telefonos).filter(phoneError);
  if (bad.length) e.telefonos = `Teléfonos: formato inválido (${bad.join(", ")}). Usa 8 a 15 dígitos, con código de país (ej. +55 21 2547 0000).`;
  if (f.whatsapp.trim() && phoneError(f.whatsapp.trim())) e.whatsapp = "WhatsApp: número inválido. Usa 8 a 15 dígitos con código de país (ej. +55 21 99999 0000).";
  if (f.sitioWeb.trim() && !/^https?:\/\/\S+$/i.test(f.sitioWeb.trim())) e.sitioWeb = "Sitio web: debe empezar con http:// o https://.";
  if (f.googleMapsUrl.trim() && !/^https?:\/\/\S+$/i.test(f.googleMapsUrl.trim())) e.googleMapsUrl = "Enlace de Google Maps: debe empezar con http:// o https://.";
  if (f.orden.trim() !== "" && !Number.isInteger(Number(f.orden))) e.orden = "Orden: debe ser un número entero.";
  return e;
}

// ─── Componentes pequeños ────────────────────────────────────────────────────

const pill = (bg: string, color: string): React.CSSProperties => ({
  display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, background: bg, color,
});
const iconBtn = (bg: string, color: string): React.CSSProperties => ({
  display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 10px", background: bg, color, border: "none", borderRadius: 6, cursor: "pointer", fontWeight: 600, fontSize: 12, textDecoration: "none",
});

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={labelStyle}>{label}</label>
      {children}
      {error && <div role="alert" style={{ color: "#dc2626", fontSize: 12, marginTop: 4 }}>{error}</div>}
    </div>
  );
}

function MiniMap({ lat, lon }: { lat: number; lon: number }) {
  const d = 0.004;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${lon - d},${lat - d},${lon + d},${lat + d}&layer=mapnik&marker=${lat},${lon}`;
  return <iframe title="Mapa de la casa de cambio" src={src} loading="lazy" style={{ width: "100%", height: 180, border: "1px solid #e8e4da", borderRadius: 8 }} />;
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function ExchangeHousesPage() {
  const { isAdmin } = usePermissions();
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [destinoId, setDestinoId] = useState("");
  const [items, setItems] = useState<House[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [zona, setZona] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [errors, setErrors] = useState<Errors>({});
  const isEdit = !!form.id;

  async function gql<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = await (client as any).graphql({ query, variables });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (res as any).data as T;
  }

  useEffect(() => {
    (async () => {
      try {
        const d = await gql<{ listDestinations?: { items?: Destination[] } }>(Q_DESTS);
        const list = [...(d?.listDestinations?.items ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre));
        setDestinations(list);
        setDestinoId((list.find((x) => x.slug === "rio-de-janeiro") ?? list[0])?.id ?? "");
        if (!list.length) setLoading(false);
      } catch {
        setLoadError("No se pudieron cargar los destinos. Revisa tu conexión o permisos e inténtalo de nuevo.");
        setLoading(false);
      }
    })();
  }, []);

  const latest = useRef("");
  async function load(id: string) {
    if (!id) return;
    latest.current = id;
    setLoading(true); setLoadError("");
    try {
      const d = await gql<{ exchangeHousesByDestino?: { items?: House[] } }>(Q_HOUSES, { destinoId: id });
      if (latest.current !== id) return;
      setItems(d?.exchangeHousesByDestino?.items ?? []);
    } catch {
      if (latest.current !== id) return;
      setItems([]);
      setLoadError("No se pudieron cargar las casas de cambio. Revisa tu conexión o permisos e inténtalo de nuevo.");
    } finally { if (latest.current === id) setLoading(false); }
  }
  useEffect(() => { void load(destinoId); }, [destinoId]); // eslint-disable-line react-hooks/exhaustive-deps

  const zonas = useMemo(() => [...new Set(items.map((h) => h.zona || "Sin zona"))].sort(), [items]);

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = items.filter((h) => {
      const z = h.zona || "Sin zona";
      if (zona && z !== zona) return false;
      return !q || [h.nombre, h.barrio, h.direccion].some((s) => (s ?? "").toLowerCase().includes(q));
    });
    const map = new Map<string, House[]>();
    for (const h of filtered) {
      const z = h.zona || "Sin zona";
      map.set(z, [...(map.get(z) ?? []), h]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([z, hs]) => [z, [...hs].sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999) || a.nombre.localeCompare(b.nombre))] as const);
  }, [items, search, zona]);

  const setField = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((p) => ({ ...p, [k]: v }));
  const close = () => { setOpen(false); setForm(emptyForm()); setErrors({}); };

  async function handleSave() {
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length) { toast.error("Corrige los campos marcados en el formulario."); return; }
    if (items.some((h) => h.slug === form.slug.trim() && h.id !== form.id)) {
      setErrors({ slug: "Slug: ya existe otra casa de cambio con este slug, usa uno distinto." });
      toast.error("Corrige los campos marcados en el formulario."); return;
    }
    if (!destinoId) { toast.error("Destino: selecciona un destino antes de guardar."); return; }
    setSaving(true);
    try {
      const num = (s: string) => (s.trim() === "" ? null : Number(s));
      const txt = (s: string) => (s.trim() === "" ? null : s.trim());
      const input: Record<string, unknown> = {
        slug: form.slug.trim(), nombre: form.nombre.trim(), nombreCorto: txt(form.nombreCorto),
        zona: txt(form.zona), barrio: txt(form.barrio), ciudad: txt(form.ciudad), direccion: txt(form.direccion),
        lat: num(form.lat), lon: num(form.lon), horario: txt(form.horario),
        whatsapp: txt(form.whatsapp), sitioWeb: txt(form.sitioWeb),
        googleMapsUrl: txt(form.googleMapsUrl), descripcion: txt(form.descripcion),
        orden: num(form.orden), notas: txt(form.notas),
      };
      const orig = items.find((h) => h.id === form.id);
      const o = orig ? toForm(orig) : emptyForm();
      // Solo se reescriben los JSON que el usuario modificó (evita perder propiedades estructuradas)
      const jsonFields: Record<string, unknown> = {};
      if (!isEdit || form.telefonos !== o.telefonos) jsonFields.telefonosJson = JSON.stringify(splitList(form.telefonos));
      if (!isEdit || form.monedas !== o.monedas) jsonFields.monedasJson = JSON.stringify(splitList(form.monedas));
      if (!isEdit || form.servicios !== o.servicios) jsonFields.serviciosJson = JSON.stringify(splitList(form.servicios));
      if (isEdit) {
        // Si cambian las coordenadas, dejan de estar verificadas
        const coordsChanged = form.lat !== o.lat || form.lon !== o.lon;
        await gql(M_UPDATE, { input: { ...input, ...jsonFields, id: form.id, ...(coordsChanged ? { coordenadasVerificadas: false } : {}) } });
      } else await gql(M_CREATE, { input: { ...input, ...jsonFields, destinoId, activo: true, validado: false } });
      toast.success(isEdit ? "Casa de cambio actualizada" : "Casa de cambio creada");
      close();
      void load(destinoId);
    } catch {
      toast.error("No se pudo guardar la casa de cambio. Inténtalo de nuevo.");
    } finally { setSaving(false); }
  }

  async function patch(h: House, changes: Partial<House>, okMsg: string) {
    try {
      await gql(M_UPDATE, { input: { id: h.id, ...changes } });
      setItems((prev) => prev.map((x) => (x.id === h.id ? { ...x, ...changes } : x)));
      toast.success(okMsg);
    } catch {
      toast.error("No se pudo actualizar el registro. Inténtalo de nuevo.");
    }
  }

  function toggleValidado(h: House) {
    const next = !h.validado;
    const msg = next
      ? `¿Marcar «${h.nombre}» como VALIDADA? Confirma que verificaste manualmente sus datos.`
      : `¿Quitar la validación de «${h.nombre}»?`;
    if (!confirm(msg)) return;
    void patch(h, { validado: next }, next ? "Marcada como validada" : "Validación retirada");
  }

  const destinoNombre = destinations.find((d) => d.id === destinoId)?.nombre ?? "—";
  const latN = form.lat.trim() !== "" ? Number(form.lat) : NaN;
  const lonN = form.lon.trim() !== "" ? Number(form.lon) : NaN;
  const previewOk = Number.isFinite(latN) && Number.isFinite(lonN) && Math.abs(latN) <= 90 && Math.abs(lonN) <= 180;
  const th: React.CSSProperties = { padding: "10px 14px", textAlign: "left", fontSize: 12, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: "0.05em" };
  const td: React.CSSProperties = { padding: "10px 14px", fontSize: 13, color: "#18372e", verticalAlign: "top" };

  return (
    <div>
      <Link to="/panel/catalogo" style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#009D91", fontSize: 13, fontWeight: 600, textDecoration: "none", marginBottom: 12 }}>
        <ArrowLeft size={14} /> Catálogo
      </Link>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Catálogo · Casas de cambio</h1>
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>{items.length} casas de cambio en {destinoNombre}, agrupadas por zona</p>
        </div>
        {isAdmin && (
          <button onClick={() => { setForm({ ...emptyForm(), ciudad: destinoNombre !== "—" ? destinoNombre : "" }); setErrors({}); setOpen(true); }}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}>
            <Plus size={16} /> Nueva casa de cambio
          </button>
        )}
      </div>

      <SearchBar value={search} onChange={setSearch} placeholder="Buscar por nombre, barrio o dirección...">
        <select aria-label="Destino" value={destinoId} onChange={(e) => { setDestinoId(e.target.value); setZona(""); }} style={selectStyle}>
          {destinations.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
        </select>
        <select aria-label="Zona" value={zona} onChange={(e) => setZona(e.target.value)} style={selectStyle}>
          <option value="">Todas las zonas</option>
          {zonas.map((z) => <option key={z} value={z}>{z}</option>)}
        </select>
      </SearchBar>

      {loadError && (
        <div role="alert" style={{ background: "#fee2e2", color: "#991b1b", border: "1px solid #fecaca", borderRadius: 10, padding: 16, marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <span>{loadError}</span>
          <button onClick={() => void load(destinoId)} style={{ padding: "6px 14px", background: "#064E3B", color: "white", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: 600 }}>Reintentar</button>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>Cargando...</div>
      ) : groups.length === 0 ? (
        !loadError && <div style={{ textAlign: "center", padding: 32, color: "#5a7566", background: "white", borderRadius: 12, border: "1px solid #F2E5C8" }}>No se encontraron casas de cambio</div>
      ) : groups.map(([z, hs]) => (
        <section key={z} style={{ marginBottom: 20 }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 15, fontWeight: 700, color: "#064E3B" }}>{z} <span style={{ color: "#5a7566", fontWeight: 500 }}>({hs.length})</span></h2>
          <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr style={{ background: "#F2E5C8" }}>
                {["Nombre", "Barrio", "Dirección", "Teléfono", "Coordenadas", "Validado", "Activo", "Acciones"].map((h) => <th key={h} style={th}>{h}</th>)}
              </tr></thead>
              <tbody>
                {hs.map((h, i) => {
                  const url = mapsUrl(h);
                  const tel = jsonToList(h.telefonosJson);
                  return (
                    <tr key={h.id} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8", opacity: h.activo === false ? 0.6 : 1 }}>
                      <td style={{ ...td, fontWeight: 600, color: "#064E3B" }}>{h.nombre}</td>
                      <td style={td}>{h.barrio || "—"}</td>
                      <td style={{ ...td, maxWidth: 260 }}>{h.direccion || "—"}</td>
                      <td style={td}>{tel.length ? tel.map((t) => <div key={t}>{t}</div>) : (h.whatsapp || "—")}</td>
                      <td style={td}>
                        {h.lat != null && h.lon != null ? <>{h.lat.toFixed(5)}, {h.lon.toFixed(5)}
                          {h.coordenadasVerificadas && <div style={{ color: "#009D91", fontSize: 11 }}>verificadas</div>}</> : "—"}
                      </td>
                      <td style={td}>{h.validado ? <span style={pill("#d1fae5", "#065f46")}>Validado</span> : <span style={pill("#fef3c7", "#92400e")}>Sin validar</span>}</td>
                      <td style={td}>{h.activo === false ? <span style={pill("#e8e4da", "#5a7566")}>Inactivo</span> : <span style={pill("#e6f4f3", "#009D91")}>Activo</span>}</td>
                      <td style={td}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {url && <a href={url} target="_blank" rel="noopener noreferrer" title="Abrir en Google Maps" style={iconBtn("#e6f4f3", "#009D91")}><MapPin size={14} /> Mapa</a>}
                          {isAdmin && (<>
                            <button onClick={() => { setForm(toForm(h)); setErrors({}); setOpen(true); }} title="Editar" aria-label={`Editar ${h.nombre}`} style={iconBtn("#F2E5C8", "#064E3B")}><Edit2 size={14} /></button>
                            <button onClick={() => void patch(h, { activo: h.activo === false }, h.activo === false ? "Activada" : "Desactivada")} title={h.activo === false ? "Activar" : "Desactivar"} aria-label={`${h.activo === false ? "Activar" : "Desactivar"} ${h.nombre}`} style={iconBtn("#F2E5C8", "#064E3B")}><Power size={14} /></button>
                            <button onClick={() => toggleValidado(h)} title={h.validado ? "Quitar validación" : "Marcar validado"} style={iconBtn(h.validado ? "#fee2e2" : "#d1fae5", h.validado ? "#dc2626" : "#065f46")}><BadgeCheck size={14} /> {h.validado ? "Quitar" : "Validar"}</button>
                          </>)}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <SlideOver open={open} onClose={close} title={isEdit ? "Editar casa de cambio" : "Nueva casa de cambio"} width={560}>
        <div>
          <div style={fieldRow}>
            <Field label="Nombre *" error={errors.nombre}><input style={inputStyle} value={form.nombre} onChange={(e) => setField("nombre", e.target.value)} /></Field>
            <Field label="Nombre corto" error={errors.nombreCorto}><input style={inputStyle} value={form.nombreCorto} onChange={(e) => setField("nombreCorto", e.target.value)} /></Field>
          </div>
          <Field label="Slug *" error={errors.slug}><input style={inputStyle} value={form.slug} onChange={(e) => setField("slug", e.target.value)} placeholder="cambio-copacabana" /></Field>
          <div style={fieldRow}>
            <Field label="Zona"><input style={inputStyle} list="eh-zonas" value={form.zona} onChange={(e) => setField("zona", e.target.value)} placeholder="Zona Sur" />
              <datalist id="eh-zonas">{zonas.filter((z) => z !== "Sin zona").map((z) => <option key={z} value={z} />)}</datalist></Field>
            <Field label="Barrio"><input style={inputStyle} value={form.barrio} onChange={(e) => setField("barrio", e.target.value)} /></Field>
          </div>
          <div style={fieldRow}>
            <Field label="Ciudad"><input style={inputStyle} value={form.ciudad} onChange={(e) => setField("ciudad", e.target.value)} /></Field>
            <Field label="Orden" error={errors.orden}><input style={inputStyle} type="number" value={form.orden} onChange={(e) => setField("orden", e.target.value)} /></Field>
          </div>
          <Field label="Dirección"><input style={inputStyle} value={form.direccion} onChange={(e) => setField("direccion", e.target.value)} /></Field>
          <div style={fieldRow}>
            <Field label="Latitud" error={errors.lat}><input style={inputStyle} inputMode="decimal" value={form.lat} onChange={(e) => setField("lat", e.target.value)} placeholder="-22.9711" /></Field>
            <Field label="Longitud" error={errors.lon}><input style={inputStyle} inputMode="decimal" value={form.lon} onChange={(e) => setField("lon", e.target.value)} placeholder="-43.1822" /></Field>
          </div>
          {previewOk && (
            <div style={{ marginBottom: 16 }}>
              <MiniMap lat={latN} lon={lonN} />
              <a href={`https://www.google.com/maps?q=${latN},${lonN}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: "#009D91", fontWeight: 600 }}>Abrir en Google Maps</a>
            </div>
          )}
          <Field label="Teléfonos (uno por línea)" error={errors.telefonos}>
            <textarea style={{ ...inputStyle, resize: "vertical", minHeight: 60 }} value={form.telefonos} onChange={(e) => setField("telefonos", e.target.value)} placeholder="+55 21 2547 0000" />
          </Field>
          <div style={fieldRow}>
            <Field label="WhatsApp" error={errors.whatsapp}><input style={inputStyle} value={form.whatsapp} onChange={(e) => setField("whatsapp", e.target.value)} placeholder="+55 21 99999 0000" /></Field>
            <Field label="Horario"><input style={inputStyle} value={form.horario} onChange={(e) => setField("horario", e.target.value)} placeholder="Lun-vie 9-18h" /></Field>
          </div>
          <Field label="Sitio web" error={errors.sitioWeb}><input style={inputStyle} value={form.sitioWeb} onChange={(e) => setField("sitioWeb", e.target.value)} placeholder="https://" /></Field>
          <Field label="Enlace de Google Maps" error={errors.googleMapsUrl}><input style={inputStyle} value={form.googleMapsUrl} onChange={(e) => setField("googleMapsUrl", e.target.value)} placeholder="https://maps.google.com/..." /></Field>
          <div style={fieldRow}>
            <Field label="Monedas (separadas por coma)"><input style={inputStyle} value={form.monedas} onChange={(e) => setField("monedas", e.target.value)} placeholder="USD, EUR, ARS" /></Field>
            <Field label="Servicios (separados por coma)"><input style={inputStyle} value={form.servicios} onChange={(e) => setField("servicios", e.target.value)} /></Field>
          </div>
          <Field label="Descripción"><textarea style={{ ...inputStyle, resize: "vertical", minHeight: 60 }} value={form.descripcion} onChange={(e) => setField("descripcion", e.target.value)} /></Field>
          <Field label="Notas"><textarea style={{ ...inputStyle, resize: "vertical", minHeight: 50 }} value={form.notas} onChange={(e) => setField("notas", e.target.value)} /></Field>
          <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
            <button onClick={close} style={{ flex: 1, padding: "10px 18px", background: "white", color: "#064E3B", border: "1px solid #e8e4da", borderRadius: 8, cursor: "pointer", fontWeight: 600 }}>Cancelar</button>
            <button onClick={() => void handleSave()} disabled={saving} style={{ flex: 1, padding: "10px 18px", background: "#064E3B", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700 }}>
              {saving ? "Guardando..." : isEdit ? "Actualizar" : "Crear"}
            </button>
          </div>
        </div>
      </SlideOver>
    </div>
  );
}
