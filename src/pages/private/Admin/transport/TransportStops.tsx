import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Edit2, Plus, Trash2 } from "lucide-react";
import SlideOver from "../../../../components/ui/SlideOver";
import { filterControlStyle, filterSelectStyle } from "../../../../components/ui/filterStyles";
import { inputStyle, labelStyle } from "../../Catalog/catalogShared";
import StopDetail from "./StopDetail";
import { MODOS, MODO_LABEL, TIPOS_PARADA, TIPO_PARADA_LABEL, ZONAS, isHttp, mutate, type Catalog, type Stop } from "./transportLib";

interface Form { id: string; codigo: string; nombre: string; modo: string; zona: string; barrio: string; lat: string; lon: string; accesible: string; fuenteUrl: string; activo: boolean; tipoParada: string; direccion: string; notas: string; coordenadasFuente: string; coordenadasVerificadas: boolean }
const empty = (): Form => ({ id: "", codigo: "", nombre: "", modo: "METRO", zona: "", barrio: "", lat: "", lon: "", accesible: "", fuenteUrl: "", activo: true, tipoParada: "PARADA", direccion: "", notas: "", coordenadasFuente: "", coordenadasVerificadas: false });
const toForm = (s: Stop): Form => ({
  id: s.id, codigo: s.codigo, nombre: s.nombre, modo: s.modo ?? "OTRO", zona: s.zona ?? "", barrio: s.barrio ?? "", lat: s.lat == null ? "" : String(s.lat),
  lon: s.lon == null ? "" : String(s.lon), accesible: s.accesible == null ? "" : String(s.accesible), fuenteUrl: s.fuenteUrl ?? "", activo: s.activo !== false,
  tipoParada: s.tipoParada ?? "PARADA", direccion: s.direccion ?? "", notas: s.notas ?? "", coordenadasFuente: s.coordenadasFuente ?? "", coordenadasVerificadas: !!s.coordenadasVerificadas,
});

export function validateStop(f: Form): string[] {
  const e: string[] = [];
  if (!f.codigo.trim()) e.push("Código: es obligatorio, por ejemplo metro-general-osorio.");
  if (!f.nombre.trim()) e.push("Nombre: es obligatorio, escribe el nombre de la parada.");
  const num = (v: string) => Number(v.replace(",", "."));
  if (f.lat.trim() && !(Math.abs(num(f.lat)) <= 90)) e.push("Latitud: debe ser un número entre -90 y 90, por ejemplo -22.9068.");
  if (f.lon.trim() && !(Math.abs(num(f.lon)) <= 180)) e.push("Longitud: debe ser un número entre -180 y 180, por ejemplo -43.1729.");
  if (!!f.lat.trim() !== !!f.lon.trim()) e.push("Coordenadas: completa latitud y longitud juntas, o deja ambas vacías.");
  if (!isHttp(f.fuenteUrl)) e.push("Fuente: la dirección debe comenzar con http:// o https://.");
  return e;
}

export default function TransportStops({ data, isAdmin, reload }: { data: Catalog; isAdmin: boolean; reload: () => Promise<void> }) {
  const [search, setSearch] = useState("");
  const [modo, setModo] = useState("");
  const [zona, setZona] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Form>(empty());
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState<Stop | null>(null);
  const lineCount = useMemo(() => { const m = new Map<string, number>(); for (const l of data.lineStops) m.set(l.stopId, (m.get(l.stopId) ?? 0) + 1); return m; }, [data.lineStops]);
  const rows = useMemo(() => {
    const q = search.toLowerCase();
    return data.stops.filter((s) => (!modo || s.modo === modo) && (!zona || (s.zona ?? "") === zona) && (!q || [s.nombre, s.codigo, s.barrio].join(" ").toLowerCase().includes(q)))
      .sort((a, b) => (a.zona ?? "~").localeCompare(b.zona ?? "~", "es") || a.nombre.localeCompare(b.nombre, "es"));
  }, [data.stops, search, modo, zona]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((p) => ({ ...p, [k]: v }));
  const field = (k: "codigo" | "nombre" | "barrio" | "lat" | "lon" | "fuenteUrl", label: string, placeholder = "") => (
    <div style={{ marginBottom: 14 }}>
      <label style={labelStyle} htmlFor={`st-${k}`}>{label}</label>
      <input id={`st-${k}`} style={inputStyle} value={form[k]} placeholder={placeholder} onChange={(e) => set(k, e.target.value)} />
    </div>
  );

  async function save() {
    const errors = validateStop(form);
    if (errors.length) { errors.forEach((m) => toast.error(m)); return; }
    setSaving(true);
    try {
      const num = (v: string) => (v.trim() ? Number(v.replace(",", ".")) : null);
      const input = {
        destinoId: data.destinoId, codigo: form.codigo.trim(), nombre: form.nombre.trim(), modo: form.modo, zona: form.zona || null, barrio: form.barrio.trim() || null,
        lat: num(form.lat), lon: num(form.lon), accesible: form.accesible === "" ? null : form.accesible === "true", fuenteUrl: form.fuenteUrl.trim() || null, activo: form.activo,
        tipoParada: form.tipoParada, direccion: form.direccion.trim() || null, notas: form.notas.trim() || null,
        coordenadasFuente: form.lat.trim() ? form.coordenadasFuente.trim() || "MANUAL" : null, coordenadasVerificadas: form.coordenadasVerificadas,
      };
      if (form.id) await mutate("update", "TransportStop", { ...input, id: form.id }); else await mutate("create", "TransportStop", input);
      toast.success(form.id ? "Parada actualizada" : "Parada creada");
      setOpen(false);
      await reload();
    } catch { toast.error("No se pudo guardar la parada. Revisa los datos e inténtalo de nuevo."); } finally { setSaving(false); }
  }
  async function remove(s: Stop) {
    if (!confirm(`¿Eliminar la parada «${s.nombre}»? También se quita de las líneas y de los lugares cercanos.`)) return;
    try {
      const acc = await (await import("./transportLib")).listAll<{ id: string; stopId: string }>("listTransportAccesses", "id stopId");
      const links = [
        ...data.lineStops.filter((x) => x.stopId === s.id).map((x) => ["TransportLineStop", x.id] as const),
        ...acc.filter((x) => x.stopId === s.id).map((x) => ["TransportAccess", x.id] as const),
      ];
      const done = await Promise.allSettled(links.map(([m, id]) => mutate("delete", m, { id })));
      if (done.some((r) => r.status === "rejected")) throw new Error("relaciones");
      await mutate("delete", "TransportStop", { id: s.id });
      toast.success("Parada eliminada");
    } catch { toast.error("No se pudo eliminar la parada por completo. Inténtalo de nuevo."); } finally { await reload(); }
  }

  const th: React.CSSProperties = { textAlign: "left", padding: "10px 14px", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.05em", color: "#064E3B", background: "#F2E5C8" };
  const td: React.CSSProperties = { padding: "9px 14px", fontSize: 13, color: "#18372e" };
  const small = { padding: "6px 10px", border: "none", borderRadius: 6, cursor: "pointer" } as const;
  return (
    <>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", margin: "16px 0" }}>
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar parada" placeholder="Parada, código o barrio..." style={{ ...filterControlStyle, flex: 1, minWidth: 220 }} />
        <select value={modo} onChange={(e) => setModo(e.target.value)} aria-label="Medio" style={filterSelectStyle}><option value="">Todos los medios</option>{MODOS.map((m) => <option key={m} value={m}>{MODO_LABEL[m]}</option>)}</select>
        <select value={zona} onChange={(e) => setZona(e.target.value)} aria-label="Zona" style={filterSelectStyle}><option value="">Todas las zonas</option>{ZONAS.map((z) => <option key={z} value={z}>{z}</option>)}</select>
        {isAdmin && <button type="button" onClick={() => { setForm(empty()); setOpen(true); }} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}><Plus size={16} /> Nueva parada</button>}
      </div>
      <p style={{ color: "#5a7566", fontSize: 13 }}>{rows.length} de {data.stops.length} paradas</p>
      <div style={{ background: "white", border: "1px solid #e8e4da", borderRadius: 12, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>{["Parada", "Medio", "Zona", "Barrio", "Coordenadas", "Líneas", ...(isAdmin ? ["Acciones"] : [])].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} onClick={() => setDetail(s)} style={{ borderTop: "1px solid #f0ece0", cursor: "pointer" }}>
                <td style={td}><b>{s.nombre}</b><div style={{ color: "#5a7566", fontSize: 12 }}>{s.codigo}</div></td>
                <td style={td}>{MODO_LABEL[s.modo ?? ""] ?? "—"}<div style={{ color: "#5a7566", fontSize: 12 }}>{TIPO_PARADA_LABEL[s.tipoParada ?? ""] ?? ""}</div></td>
                <td style={td}>{s.zona ?? "Sin zona"}</td>
                <td style={td}>{s.barrio ?? "—"}</td>
                <td style={td}>{s.lat != null && s.lon != null ? `${s.lat.toFixed(4)}, ${s.lon.toFixed(4)}` : "Sin coordenadas"}</td>
                <td style={{ ...td, textAlign: "center" }}>{lineCount.get(s.id) ?? 0}</td>
                {isAdmin && <td style={td} onClick={(e) => e.stopPropagation()}><div style={{ display: "flex", gap: 8 }}>
                  <button type="button" onClick={() => { setForm(toForm(s)); setOpen(true); }} aria-label={`Editar ${s.nombre}`} style={{ ...small, background: "#F2E5C8", color: "#064E3B" }}><Edit2 size={14} /></button>
                  <button type="button" onClick={() => void remove(s)} aria-label={`Eliminar ${s.nombre}`} style={{ ...small, background: "#fee2e2", color: "#dc2626" }}><Trash2 size={14} /></button>
                </div></td>}
              </tr>
            ))}
            {!rows.length && <tr><td style={td} colSpan={7}>No hay paradas con esos filtros.</td></tr>}
          </tbody>
        </table>
      </div>
      <StopDetail stop={detail} data={data} isAdmin={isAdmin} onClose={() => setDetail(null)} onEdit={(st) => { setDetail(null); setForm(toForm(st)); setOpen(true); }} />
      <SlideOver open={open} onClose={() => setOpen(false)} title={form.id ? "Editar parada" : "Nueva parada"} width={520}>
        <div>
          {field("codigo", "Código *", "metro-general-osorio")}
          {field("nombre", "Nombre *", "General Osório")}
          <div style={{ marginBottom: 14 }}><label style={labelStyle} htmlFor="st-modo">Medio</label>
            <select id="st-modo" style={inputStyle} value={form.modo} onChange={(e) => set("modo", e.target.value)}>{MODOS.map((m) => <option key={m} value={m}>{MODO_LABEL[m]}</option>)}</select></div>
          <div style={{ marginBottom: 14 }}><label style={labelStyle} htmlFor="st-zona">Zona</label>
            <select id="st-zona" style={inputStyle} value={form.zona} onChange={(e) => set("zona", e.target.value)}><option value="">Sin zona</option>{ZONAS.map((z) => <option key={z} value={z}>{z}</option>)}</select></div>
          <div style={{ marginBottom: 14 }}><label style={labelStyle} htmlFor="st-tipo">Tipo de parada</label>
            <select id="st-tipo" style={inputStyle} value={form.tipoParada} onChange={(e) => set("tipoParada", e.target.value)}>{TIPOS_PARADA.map((t) => <option key={t} value={t}>{TIPO_PARADA_LABEL[t]}</option>)}</select></div>
          {field("barrio", "Barrio", "Ipanema")}
          <div style={{ marginBottom: 14 }}><label style={labelStyle} htmlFor="st-dir">Dirección</label>
            <input id="st-dir" style={inputStyle} value={form.direccion} onChange={(e) => set("direccion", e.target.value)} /></div>
          {field("lat", "Latitud", "-22.9068")}
          {field("lon", "Longitud", "-43.1729")}
          <div style={{ marginBottom: 14 }}><label style={labelStyle} htmlFor="st-acc">Accesible</label>
            <select id="st-acc" style={inputStyle} value={form.accesible} onChange={(e) => set("accesible", e.target.value)}><option value="">Sin dato</option><option value="true">Sí</option><option value="false">No</option></select></div>
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 14, fontSize: 14 }}><input type="checkbox" checked={form.coordenadasVerificadas} onChange={(e) => set("coordenadasVerificadas", e.target.checked)} /> Coordenadas verificadas en el mapa</label>
          <div style={{ marginBottom: 14 }}><label style={labelStyle} htmlFor="st-notas">Notas</label>
            <input id="st-notas" style={inputStyle} value={form.notas} onChange={(e) => set("notas", e.target.value)} /></div>
          {field("fuenteUrl", "Fuente (enlace)", "https://…")}
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 16, fontSize: 14 }}><input type="checkbox" checked={form.activo} onChange={(e) => set("activo", e.target.checked)} /> Visible</label>
          <button type="button" onClick={() => void save()} disabled={saving} style={{ padding: "10px 20px", background: "#064E3B", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700 }}>{saving ? "Guardando…" : "Guardar parada"}</button>
        </div>
      </SlideOver>
    </>
  );
}
