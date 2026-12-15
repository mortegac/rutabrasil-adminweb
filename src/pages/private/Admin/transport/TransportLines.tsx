import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Edit2, Plus, Trash2, X } from "lucide-react";
import SlideOver from "../../../../components/ui/SlideOver";
import StatCards from "../../../../components/ui/StatCards";
import { filterControlStyle, filterSelectStyle } from "../../../../components/ui/filterStyles";
import { inputStyle, labelStyle } from "../../Catalog/catalogShared";
import {
  ESTADOS, ESTADO_LABEL, MODOS, MODO_LABEL, ZONAS, groupByZone, isHttp, mutate, stopsOfLine, type Catalog, type Line,
} from "./transportLib";

interface Form {
  id: string; operatorId: string; codigo: string; nombre: string; modo: string; zona: string; color: string; origen: string; destinoNombre: string;
  horarioTexto: string; frecuenciaTexto: string; tarifaBRL: string; estado: string; notas: string; fuenteUrl: string; activo: boolean;
}
const empty = (): Form => ({ id: "", operatorId: "", codigo: "", nombre: "", modo: "METRO", zona: "", color: "", origen: "", destinoNombre: "", horarioTexto: "", frecuenciaTexto: "", tarifaBRL: "", estado: "ACTIVA", notas: "", fuenteUrl: "", activo: true });
const toForm = (l: Line): Form => ({
  id: l.id, operatorId: l.operatorId, codigo: l.codigo, nombre: l.nombre, modo: l.modo ?? "OTRO", zona: l.zona ?? "", color: l.color ?? "", origen: l.origen ?? "",
  destinoNombre: l.destinoNombre ?? "", horarioTexto: l.horarioTexto ?? "", frecuenciaTexto: l.frecuenciaTexto ?? "",
  tarifaBRL: l.tarifaBRL == null ? "" : String(l.tarifaBRL), estado: l.estado ?? "ACTIVA", notas: l.notas ?? "", fuenteUrl: l.fuenteUrl ?? "", activo: l.activo !== false,
});

/** Un mensaje por campo con problema: qué pasa y cómo corregirlo. */
export function validateLine(f: Form): string[] {
  const e: string[] = [];
  if (!f.operatorId) e.push("Operador: elige a qué operador pertenece la línea.");
  if (!f.codigo.trim()) e.push("Código: es obligatorio, por ejemplo M1 o TransCarioca.");
  if (!f.nombre.trim()) e.push("Nombre: es obligatorio, escribe el nombre de la línea.");
  if (f.tarifaBRL.trim() && !(Number(f.tarifaBRL.replace(",", ".")) >= 0)) e.push("Tarifa: debe ser un número en reales, por ejemplo 7.50.");
  if (f.color.trim() && !/^#[0-9a-fA-F]{6}$/.test(f.color.trim())) e.push("Color: usa el formato #RRGGBB, por ejemplo #F58220.");
  if (!isHttp(f.fuenteUrl)) e.push("Fuente: la dirección debe comenzar con http:// o https://.");
  return e;
}

export default function TransportLines({ data, isAdmin, reload }: { data: Catalog; isAdmin: boolean; reload: () => Promise<void> }) {
  const [search, setSearch] = useState("");
  const [modo, setModo] = useState("");
  const [zona, setZona] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Form>(empty());
  const [saving, setSaving] = useState(false);
  const [addStop, setAddStop] = useState("");
  const opName = useMemo(() => new Map(data.operators.map((o) => [o.id, o.nombre])), [data.operators]);
  const count = useMemo(() => { const m = new Map<string, number>(); for (const l of data.lineStops) m.set(l.lineId, (m.get(l.lineId) ?? 0) + 1); return m; }, [data.lineStops]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return data.lines.filter((l) =>
      (!modo || l.modo === modo) && (!zona || (l.zona ?? "") === zona) &&
      (!q || [l.nombre, l.codigo, l.origen, l.destinoNombre, opName.get(l.operatorId)].join(" ").toLowerCase().includes(q)));
  }, [data.lines, search, modo, zona, opName]);
  const groups = useMemo(() => groupByZone(filtered), [filtered]);

  const stats = [
    { label: "Líneas", value: filtered.length, detail: `${data.lines.length} en total` },
    { label: "Zonas", value: groups.length, detail: groups.map(([z]) => z).join(" · ") || "—" },
    { label: "Paradas", value: data.stops.length, detail: "Estaciones, terminales y paradas" },
    { label: "Operadores", value: data.operators.length, detail: "Incluye pago y organismos" },
  ];

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((p) => ({ ...p, [k]: v }));
  const field = (k: keyof Form & string, label: string, placeholder = "") => (
    <div style={{ marginBottom: 14 }}>
      <label style={labelStyle} htmlFor={`ln-${k}`}>{label}</label>
      <input id={`ln-${k}`} style={inputStyle} value={String(form[k])} placeholder={placeholder} onChange={(e) => set(k, e.target.value as Form[typeof k])} />
    </div>
  );
  const select = (k: "operatorId" | "modo" | "zona" | "estado", label: string, options: [string, string][]) => (
    <div style={{ marginBottom: 14 }}>
      <label style={labelStyle} htmlFor={`ln-${k}`}>{label}</label>
      <select id={`ln-${k}`} style={inputStyle} value={form[k]} onChange={(e) => set(k, e.target.value)}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  );

  async function save() {
    const errors = validateLine(form);
    if (errors.length) { errors.forEach((m) => toast.error(m)); return; }
    setSaving(true);
    try {
      const input = {
        operatorId: form.operatorId, destinoId: data.destinoId, codigo: form.codigo.trim(), nombre: form.nombre.trim(), modo: form.modo,
        color: form.color.trim() || null, zona: form.zona || null, origen: form.origen.trim() || null, destinoNombre: form.destinoNombre.trim() || null,
        horarioTexto: form.horarioTexto.trim() || null, frecuenciaTexto: form.frecuenciaTexto.trim() || null,
        tarifaBRL: form.tarifaBRL.trim() ? Number(form.tarifaBRL.replace(",", ".")) : null, estado: form.estado,
        notas: form.notas.trim() || null, fuenteUrl: form.fuenteUrl.trim() || null, activo: form.activo,
      };
      if (form.id) await mutate("update", "TransportLine", { ...input, id: form.id });
      else { const r = await mutate("create", "TransportLine", input); setForm((p) => ({ ...p, id: r.createTransportLine.id })); }
      toast.success(form.id ? "Línea actualizada" : "Línea creada");
      await reload();
      if (!form.id) setOpen(false);
    } catch {
      toast.error("No se pudo guardar la línea. Revisa los datos e inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(l: Line) {
    if (!confirm(`¿Eliminar la línea «${l.nombre}» y el orden de sus paradas? Las paradas no se eliminan.`)) return;
    try {
      const links = data.lineStops.filter((x) => x.lineId === l.id);
      const done = await Promise.allSettled(links.map((x) => mutate("delete", "TransportLineStop", { id: x.id })));
      if (done.some((r) => r.status === "rejected")) throw new Error("paradas");
      await mutate("delete", "TransportLine", { id: l.id });
      toast.success("Línea eliminada");
    } catch {
      toast.error("No se pudo eliminar la línea por completo. Inténtalo de nuevo.");
    } finally {
      await reload();
    }
  }

  const current = form.id ? stopsOfLine(form.id, data.lineStops, data.stops) : [];
  async function addStopToLine() {
    if (!addStop || !form.id) return;
    try {
      const next = current.reduce((m, x) => Math.max(m, x.link.orden), 0) + 1;
      await mutate("create", "TransportLineStop", { lineId: form.id, stopId: addStop, orden: next });
      setAddStop("");
      await reload();
    } catch { toast.error("No se pudo agregar la parada a la línea."); }
  }
  async function reorder(id: string, orden: string) {
    const n = Number(orden);
    if (!Number.isInteger(n) || n < 1) { toast.error("Orden: debe ser un número entero desde 1."); return; }
    try { await mutate("update", "TransportLineStop", { id, orden: n }); await reload(); } catch { toast.error("No se pudo cambiar el orden."); }
  }
  async function removeStop(id: string) {
    try { await mutate("delete", "TransportLineStop", { id }); await reload(); } catch { toast.error("No se pudo quitar la parada de la línea."); }
  }

  const th: React.CSSProperties = { textAlign: "left", padding: "10px 14px", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.05em", color: "#064E3B", background: "#F2E5C8" };
  const td: React.CSSProperties = { padding: "10px 14px", fontSize: 13, color: "#18372e", verticalAlign: "top" };
  const small = { padding: "6px 10px", border: "none", borderRadius: 6, cursor: "pointer" } as const;
  const lineStopsOptions = data.stops.filter((s) => !current.some((c) => c.stop.id === s.id)).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  return (
    <>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", margin: "16px 0" }}>
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar línea" placeholder="Línea, terminal u operador..." style={{ ...filterControlStyle, flex: 1, minWidth: 220 }} />
        <select value={modo} onChange={(e) => setModo(e.target.value)} aria-label="Medio" style={filterSelectStyle}>
          <option value="">Todos los medios</option>{MODOS.map((m) => <option key={m} value={m}>{MODO_LABEL[m]}</option>)}
        </select>
        <select value={zona} onChange={(e) => setZona(e.target.value)} aria-label="Zona" style={filterSelectStyle}>
          <option value="">Todas las zonas</option>{ZONAS.map((z) => <option key={z} value={z}>{z}</option>)}
        </select>
        {isAdmin && (
          <button type="button" onClick={() => { setForm({ ...empty(), operatorId: data.operators[0]?.id ?? "" }); setOpen(true); }}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}>
            <Plus size={16} /> Nueva línea
          </button>
        )}
      </div>
      <StatCards cards={stats} />
      {groups.length === 0 && <p style={{ color: "#5a7566" }}>No hay líneas con esos filtros.</p>}
      {groups.map(([z, rows]) => (
        <section key={z} aria-label={z} style={{ background: "white", border: "1px solid #e8e4da", borderRadius: 12, marginBottom: 16, overflow: "hidden" }}>
          <h2 style={{ margin: 0, padding: "12px 16px", fontSize: 16, color: "#064E3B" }}>{z} <span style={{ fontWeight: 400, color: "#5a7566", fontSize: 13 }}>· {rows.length} {rows.length === 1 ? "línea" : "líneas"}</span></h2>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr>{["Línea", "Operador", "Medio", "Recorrido", "Paradas", "Tarifa", "Estado", ...(isAdmin ? ["Acciones"] : [])].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.sort((a, b) => a.nombre.localeCompare(b.nombre, "es")).map((l) => (
                  <tr key={l.id} style={{ borderTop: "1px solid #f0ece0" }}>
                    <td style={td}><span aria-hidden="true" style={{ display: "inline-block", width: 10, height: 10, borderRadius: 5, background: l.color || "#c9d3cc", marginRight: 8 }} /><b>{l.nombre}</b><div style={{ color: "#5a7566", fontSize: 12 }}>{l.codigo}</div></td>
                    <td style={td}>{opName.get(l.operatorId) ?? "—"}</td>
                    <td style={td}>{MODO_LABEL[l.modo ?? ""] ?? "—"}</td>
                    <td style={td}>{l.origen || l.destinoNombre ? `${l.origen ?? "—"} → ${l.destinoNombre ?? "—"}` : "—"}{l.notas && <div style={{ color: "#5a7566", fontSize: 12, maxWidth: 320 }}>{l.notas}</div>}</td>
                    <td style={{ ...td, textAlign: "center" }}>{count.get(l.id) ?? 0}</td>
                    <td style={{ ...td, whiteSpace: "nowrap" }}>{l.tarifaBRL == null ? "—" : `R$ ${l.tarifaBRL.toFixed(2).replace(".", ",")}`}</td>
                    <td style={td}>{ESTADO_LABEL[l.estado ?? ""] ?? "Sin dato"}{l.activo === false ? " · oculta" : ""}</td>
                    {isAdmin && (
                      <td style={td}><div style={{ display: "flex", gap: 8 }}>
                        <button type="button" onClick={() => { setForm(toForm(l)); setOpen(true); }} aria-label={`Editar ${l.nombre}`} style={{ ...small, background: "#F2E5C8", color: "#064E3B" }}><Edit2 size={14} /></button>
                        <button type="button" onClick={() => void remove(l)} aria-label={`Eliminar ${l.nombre}`} style={{ ...small, background: "#fee2e2", color: "#dc2626" }}><Trash2 size={14} /></button>
                      </div></td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <SlideOver open={open} onClose={() => setOpen(false)} title={form.id ? "Editar línea" : "Nueva línea"} width={560}>
        <div>
          {select("operatorId", "Operador *", [["", "Elige un operador"], ...data.operators.map((o) => [o.id, o.nombre] as [string, string])])}
          {field("codigo", "Código *", "M1")}
          {field("nombre", "Nombre *", "Línea 1 Laranja")}
          {select("modo", "Medio", MODOS.map((m) => [m, MODO_LABEL[m]!]))}
          {select("zona", "Zona", [["", "Sin zona"], ...ZONAS.map((z) => [z, z] as [string, string])])}
          {field("color", "Color", "#F58220")}
          {field("origen", "Origen (terminal)")}
          {field("destinoNombre", "Destino (terminal)")}
          {field("horarioTexto", "Horario")}
          {field("frecuenciaTexto", "Frecuencia")}
          {field("tarifaBRL", "Tarifa (R$)", "7.50")}
          {select("estado", "Estado", ESTADOS.map((s) => [s, ESTADO_LABEL[s]!]))}
          {field("notas", "Notas")}
          {field("fuenteUrl", "Fuente (enlace)", "https://…")}
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 16, fontSize: 14 }}>
            <input type="checkbox" checked={form.activo} onChange={(e) => set("activo", e.target.checked)} /> Visible (activa en el catálogo)
          </label>
          <button type="button" onClick={() => void save()} disabled={saving} style={{ padding: "10px 20px", background: "#064E3B", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700 }}>
            {saving ? "Guardando…" : "Guardar línea"}
          </button>

          {form.id && (
            <div style={{ marginTop: 28, borderTop: "1px solid #e8e4da", paddingTop: 16 }}>
              <h3 style={{ margin: "0 0 10px", fontSize: 15, color: "#064E3B" }}>Paradas de la línea ({current.length})</h3>
              <ol style={{ margin: 0, padding: 0, listStyle: "none" }}>
                {current.map(({ link, stop }) => (
                  <li key={link.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 0", borderBottom: "1px solid #f0ece0", fontSize: 13 }}>
                    <input aria-label={`Orden de ${stop.nombre}`} defaultValue={link.orden} onBlur={(e) => { if (e.target.value !== String(link.orden)) void reorder(link.id, e.target.value); }} style={{ ...inputStyle, width: 56, padding: "4px 6px" }} />
                    <span style={{ flex: 1 }}>{stop.nombre}<span style={{ color: "#5a7566" }}> · {stop.zona ?? "Sin zona"}</span></span>
                    <button type="button" onClick={() => void removeStop(link.id)} aria-label={`Quitar ${stop.nombre}`} style={{ ...small, background: "#fee2e2", color: "#dc2626" }}><X size={14} /></button>
                  </li>
                ))}
              </ol>
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <select aria-label="Agregar parada" value={addStop} onChange={(e) => setAddStop(e.target.value)} style={inputStyle}>
                  <option value="">Agregar una parada…</option>
                  {lineStopsOptions.map((s) => <option key={s.id} value={s.id}>{s.nombre} · {MODO_LABEL[s.modo ?? ""] ?? ""}</option>)}
                </select>
                <button type="button" onClick={() => void addStopToLine()} disabled={!addStop} style={{ ...small, background: "#FFC928", color: "#064E3B", fontWeight: 700 }}>Agregar</button>
              </div>
              <p style={{ fontSize: 12, color: "#5a7566" }}>El orden se cambia escribiendo el número y saliendo del campo.</p>
            </div>
          )}
        </div>
      </SlideOver>
    </>
  );
}
