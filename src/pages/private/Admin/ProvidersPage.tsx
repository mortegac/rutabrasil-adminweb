import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import { Plus, Edit2, Trash2, ExternalLink, BadgeCheck } from "lucide-react";
import SlideOver from "../../../components/ui/SlideOver";
import DateRangeFilters from "../../../components/ui/DateRangeFilters";
import FilterField from "../../../components/ui/FilterField";
import StatCards from "../../../components/ui/StatCards";
import DayGroupedTable from "../../../components/ui/DayGroupedTable";
import { filterControlStyle, filterSelectStyle } from "../../../components/ui/filterStyles";
import { useDateRange } from "../../../hooks/useDateRange";
import { countBy, topLine } from "../../../lib/dateRange";
import { usePermissions } from "../../../hooks/usePermissions";
import { inputStyle, labelStyle, fieldRow } from "../Catalog/catalogShared";

// Proveedores de servicios (ServiceProvider) y los lugares (Place) que atiende cada uno (PlaceProvider).

interface Service { nombre: string; valor: string; moneda: string; nota: string }
interface Provider {
  id: string; nombre: string; telefonosJson?: string | null; email?: string | null;
  redesJson?: string | null; sitioWeb?: string | null; validado: boolean;
  ultimaValidacion?: string | null; serviciosJson?: string | null; notas?: string | null; createdAt: string;
}
interface Link { id: string; placeId: string; providerId: string }
interface Place { id: string; nombre: string; destinoId: string }
interface Destination { id: string; nombre: string }
interface Form {
  id: string; nombre: string; telefonos: string; email: string; instagram: string; facebook: string;
  otraRed: string; sitioWeb: string; validado: boolean; ultimaValidacion: string; notas: string;
  servicios: Service[]; placeIds: string[];
}

const emptyService = (): Service => ({ nombre: "", valor: "", moneda: "BRL", nota: "" });
const emptyForm = (): Form => ({
  id: "", nombre: "", telefonos: "", email: "", instagram: "", facebook: "", otraRed: "", sitioWeb: "",
  validado: false, ultimaValidacion: "", notas: "", servicios: [], placeIds: [],
});

const PROVIDER_FIELDS =
  "id nombre telefonosJson email redesJson sitioWeb validado ultimaValidacion serviciosJson notas createdAt";

function parse<T>(json: string | null | undefined, fallback: T): T {
  try {
    return json ? (JSON.parse(json) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function gql<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const res = await (client as any).graphql({ query, variables });
  return res.data as T;
}

async function listAll<T>(name: string, fields: string): Promise<T[]> {
  const query = `query List($nextToken: String) { ${name}(limit: 1000, nextToken: $nextToken) { items { ${fields} } nextToken } }`;
  const items: T[] = [];
  let nextToken: string | null = null;
  do {
    const data: Record<string, { items: T[]; nextToken: string | null }> = await gql(query, { nextToken });
    items.push(...data[name].items);
    nextToken = data[name].nextToken;
  } while (nextToken);
  return items;
}

const mutate = (op: "create" | "update" | "delete", model: string, input: Record<string, unknown>) =>
  gql<Record<string, { id: string }>>(
    `mutation M($input: ${op[0].toUpperCase() + op.slice(1)}${model}Input!) { ${op}${model}(input: $input) { id } }`,
    { input },
  );

/** Un mensaje por campo con problema: qué pasa y cómo corregirlo. */
function validate(f: Form): string[] {
  const errors: string[] = [];
  if (!f.nombre.trim()) errors.push("Nombre: es obligatorio, escribe el nombre del proveedor.");
  if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) errors.push("Email: formato inválido, usa nombre@dominio.com.");
  for (const [label, url] of [["Instagram", f.instagram], ["Facebook", f.facebook], ["Otra red", f.otraRed], ["Página web", f.sitioWeb]]) {
    if (url.trim() && !/^https?:\/\//.test(url.trim())) errors.push(`${label}: la dirección debe comenzar con http:// o https://.`);
  }
  if (f.validado && !f.ultimaValidacion) errors.push("Última validación: indica la fecha, porque el proveedor está marcado como validado.");
  f.servicios.forEach((s, i) => {
    if (!s.nombre.trim()) errors.push(`Servicio ${i + 1}: escribe el nombre o elimina la fila.`);
    if (s.valor.trim() && !(Number(s.valor) >= 0)) errors.push(`Servicio ${i + 1}: el valor debe ser un número (ej: 290).`);
  });
  return errors;
}

export default function ProvidersPage() {
  // La API solo permite ADMIN sobre proveedores.
  const { isAdmin } = usePermissions();
  const [items, setItems] = useState<Provider[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [slideOpen, setSlideOpen] = useState(false);
  const [form, setForm] = useState<Form>(emptyForm());
  const [destinoId, setDestinoId] = useState("");
  const [search, setSearch] = useState("");
  const [filterValid, setFilterValid] = useState("");
  const dates = useDateRange();
  const isEdit = !!form.id;

  async function load() {
    setLoading(true);
    try {
      const [prov, lnk, pl, dest] = await Promise.all([
        listAll<Provider>("listServiceProviders", PROVIDER_FIELDS),
        listAll<Link>("listPlaceProviders", "id placeId providerId"),
        listAll<Place>("listPlaces", "id nombre destinoId"),
        listAll<Destination>("listDestinations", "id nombre"),
      ]);
      setItems([...prov].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setLinks(lnk);
      setPlaces([...pl].sort((a, b) => a.nombre.localeCompare(b.nombre)));
      setDestinations([...dest].sort((a, b) => a.nombre.localeCompare(b.nombre)));
    } catch {
      toast.error("Error cargando los proveedores");
    } finally {
      setLoading(false);
    }
  }
  // Es un maestro: el rango parte amplio para no ocultar proveedores antiguos.
  useEffect(() => { dates.setDesde("2026-01-01"); void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const placeName = useMemo(() => new Map(places.map((p) => [p.id, p.nombre])), [places]);
  // Zona = destino del catálogo (las mismas zonas de /panel/catalogo), deducida de los lugares que atiende.
  const destName = useMemo(() => new Map(destinations.map((d) => [d.id, d.nombre])), [destinations]);
  const placeDest = useMemo(() => new Map(places.map((p) => [p.id, p.destinoId])), [places]);
  const zonesOf = (providerId: string): string[] => {
    const names = links.filter((l) => l.providerId === providerId)
      .map((l) => destName.get(placeDest.get(l.placeId) ?? ""))
      .filter((n): n is string => !!n);
    return [...new Set(names)].sort((a, b) => a.localeCompare(b, "es"));
  };
  const placesOf = (providerId: string) => links.filter((l) => l.providerId === providerId);

  function setField<K extends keyof Form>(key: K, val: Form[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }
  const setService = (i: number, patch: Partial<Service>) =>
    setField("servicios", form.servicios.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const togglePlace = (id: string) =>
    setField("placeIds", form.placeIds.includes(id) ? form.placeIds.filter((p) => p !== id) : [...form.placeIds, id]);

  function handleClose() { setSlideOpen(false); setForm(emptyForm()); setDestinoId(""); }

  function handleEdit(p: Provider) {
    const redes = parse<Record<string, string>>(p.redesJson, {});
    const placeIds = placesOf(p.id).map((l) => l.placeId).filter((id) => placeName.has(id));
    setForm({
      id: p.id, nombre: p.nombre, telefonos: parse<string[]>(p.telefonosJson, []).join(", "), email: p.email ?? "",
      instagram: redes.instagram ?? "", facebook: redes.facebook ?? "", otraRed: redes.otra ?? "",
      sitioWeb: p.sitioWeb ?? "", validado: p.validado, ultimaValidacion: p.ultimaValidacion ?? "", notas: p.notas ?? "",
      servicios: parse<{ nombre: string; valor?: number | null; moneda?: string; nota?: string }[]>(p.serviciosJson, [])
        .map((s) => ({ nombre: s.nombre, valor: s.valor == null ? "" : String(s.valor), moneda: s.moneda ?? "BRL", nota: s.nota ?? "" })),
      placeIds,
    });
    setDestinoId(places.find((pl) => placeIds.includes(pl.id))?.destinoId ?? "");
    setSlideOpen(true);
  }

  async function handleSave() {
    const errors = validate(form);
    if (errors.length) { errors.forEach((e) => toast.error(e)); return; }
    setSaving(true);
    try {
      const redes = Object.fromEntries(
        Object.entries({ instagram: form.instagram, facebook: form.facebook, otra: form.otraRed })
          .map(([k, v]) => [k, v.trim()]).filter(([, v]) => v),
      );
      const input = {
        nombre: form.nombre.trim(),
        telefonosJson: JSON.stringify(form.telefonos.split(",").map((t) => t.trim()).filter(Boolean)),
        email: form.email.trim() || null,
        redesJson: JSON.stringify(redes),
        sitioWeb: form.sitioWeb.trim() || null,
        validado: form.validado,
        ultimaValidacion: form.ultimaValidacion || null,
        serviciosJson: JSON.stringify(form.servicios.map((s) => ({
          nombre: s.nombre.trim(), valor: s.valor.trim() ? Number(s.valor) : null, moneda: s.moneda, nota: s.nota.trim(),
        }))),
        notas: form.notas.trim() || null,
      };
      let providerId = form.id;
      if (isEdit) await mutate("update", "ServiceProvider", { ...input, id: providerId });
      else {
        providerId = (await mutate("create", "ServiceProvider", input)).createServiceProvider.id;
        setForm((prev) => ({ ...prev, id: providerId })); // si fallan los lugares, reintentar no duplica
      }
      const current = placesOf(providerId);
      const results = await Promise.allSettled([
        ...form.placeIds.filter((id) => !current.some((l) => l.placeId === id))
          .map((placeId) => mutate("create", "PlaceProvider", { placeId, providerId })),
        ...current.filter((l) => !form.placeIds.includes(l.placeId))
          .map((l) => mutate("delete", "PlaceProvider", { id: l.id })),
      ]);
      if (results.some((r) => r.status === "rejected")) throw new Error("lugares");
      toast.success(isEdit ? "Proveedor actualizado" : "Proveedor creado");
      handleClose();
    } catch {
      toast.error("No se pudo guardar por completo el proveedor. Revisa los datos e inténtalo de nuevo.");
    } finally {
      await load();
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar este proveedor y su relación con los lugares?")) return;
    try {
      const results = await Promise.allSettled(placesOf(id).map((l) => mutate("delete", "PlaceProvider", { id: l.id })));
      if (results.some((r) => r.status === "rejected")) throw new Error("lugares");
      await mutate("delete", "ServiceProvider", { id });
      toast.success("Proveedor eliminado");
    } catch {
      toast.error("Error eliminando el proveedor");
    } finally {
      void load();
    }
  }

  const filtered = useMemo(() => {
    if (!dates.range) return [];
    const from = new Date(dates.range.from).getTime();
    const to = new Date(dates.range.to).getTime();
    const q = search.toLowerCase();
    return items.filter((p) => {
      const t = new Date(p.createdAt).getTime();
      if (t < from || t > to) return false;
      const text = [p.nombre, p.email, p.telefonosJson, p.serviciosJson, ...zonesOf(p.id)].join(" ").toLowerCase();
      return (!q || text.includes(q)) && (!filterValid || String(p.validado) === filterValid);
    });
  }, [items, dates.range, search, filterValid, links, destName, placeDest]); // eslint-disable-line react-hooks/exhaustive-deps

  const stats = useMemo(() => {
    const ids = new Set(filtered.map((p) => p.id));
    const mine = links.filter((l) => ids.has(l.providerId));
    const byPlace = countBy(mine, (l) => placeName.get(l.placeId) ?? "—");
    const validados = filtered.filter((p) => p.validado).length;
    const servicios = filtered.reduce((n, p) => n + parse<unknown[]>(p.serviciosJson, []).length, 0);
    return [
      { label: "Proveedores", value: filtered.length, detail: `${dates.desde} → ${dates.hasta}` },
      { label: "Validados", value: validados, detail: `Sin validar: ${filtered.length - validados}` },
      { label: "Lugares cubiertos", value: byPlace.length, detail: topLine(byPlace) },
      { label: "Servicios ofrecidos", value: servicios, detail: "Suma de todos los proveedores" },
    ];
  }, [filtered, links, placeName, dates.desde, dates.hasta]);

  const link = { color: "#009D91", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4 } as const;
  const smallButton = { padding: "6px 10px", border: "none", borderRadius: 6, cursor: "pointer" } as const;
  const text = (key: "nombre" | "telefonos" | "email" | "instagram" | "facebook" | "otraRed" | "sitioWeb", label: string, placeholder: string) => (
    <div style={{ marginBottom: 16 }}>
      <label style={labelStyle} htmlFor={`prov-${key}`}>{label}</label>
      <input id={`prov-${key}`} style={inputStyle} value={form[key]} placeholder={placeholder}
        onChange={(e) => setField(key, e.target.value)} />
    </div>
  );

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Proveedores de servicios</h1>
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>
            Guías y operadores, sus servicios y los lugares que atienden
          </p>
        </div>
        {isAdmin && (
          <button onClick={() => { setForm(emptyForm()); setSlideOpen(true); }}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 }}>
            <Plus size={16} /> Nuevo proveedor
          </button>
        )}
      </div>

      <DateRangeFilters range={dates}>
        <FilterField label="Buscar" htmlFor="filtro-buscar" grow>
          <input id="filtro-buscar" type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre, teléfono, email, servicio o zona..." style={{ ...filterControlStyle, width: "100%" }} />
        </FilterField>
        <FilterField label="Validación" htmlFor="filtro-validado">
          <select id="filtro-validado" value={filterValid} onChange={(e) => setFilterValid(e.target.value)} style={filterSelectStyle}>
            <option value="">Todos</option>
            <option value="true">Validados</option>
            <option value="false">Sin validar</option>
          </select>
        </FilterField>
      </DateRangeFilters>

      <StatCards cards={stats} />

      <DayGroupedTable
        title="Proveedores"
        subtitle="Del más reciente al más antiguo, agrupados por día de registro"
        columns={["Proveedor", "Contacto", "Zona", "Lugares", "Validación", "Acciones"]}
        rows={filtered}
        getKey={(p) => p.id}
        getDate={(p) => p.createdAt}
        noun={{ singular: "proveedor", plural: "proveedores" }}
        loading={loading}
        emptyMessage={dates.error ? "Corrige el rango de fechas para ver los proveedores." : "No hay proveedores en el rango de fechas seleccionado."}
        renderCells={(p) => {
          const redes = parse<Record<string, string>>(p.redesJson, {});
          const webs = [...Object.entries(redes), ...(p.sitioWeb ? [["web", p.sitioWeb]] : [])];
          const names = placesOf(p.id).map((l) => placeName.get(l.placeId)).filter(Boolean);
          return (
            <>
              <td style={{ padding: "11px 16px", maxWidth: 300 }}>
                <div style={{ fontWeight: 700, color: "#18372e", fontSize: 13 }}>{p.nombre}</div>
                <div style={{ fontSize: 12, color: "#5a7566", marginTop: 3 }}>
                  {parse<{ nombre: string }[]>(p.serviciosJson, []).map((s) => s.nombre).join(" · ").slice(0, 110) || "Sin servicios"}
                </div>
              </td>
              <td style={{ padding: "11px 16px", fontSize: 12, color: "#18372e" }}>
                <div>{parse<string[]>(p.telefonosJson, []).join(", ")}</div>
                {p.email && <div>{p.email}</div>}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  {webs.map(([k, url]) => (
                    <a key={k} href={url} target="_blank" rel="noopener noreferrer" style={link}><ExternalLink size={12} />{k}</a>
                  ))}
                </div>
              </td>
              <td style={{ padding: "11px 16px", fontSize: 12, color: "#18372e", maxWidth: 200 }}>
                {zonesOf(p.id).map((z) => (
                  <span key={z} style={{ display: "inline-block", margin: "0 4px 4px 0", padding: "2px 8px", borderRadius: 12, background: "#e6f4f3", color: "#00776e", fontWeight: 600 }}>{z}</span>
                ))}
                {!zonesOf(p.id).length && "Sin zona"}
              </td>
              <td style={{ padding: "11px 16px", fontSize: 12, color: "#18372e", maxWidth: 240 }}>{names.join(", ") || "—"}</td>
              <td style={{ padding: "11px 16px", whiteSpace: "nowrap" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700, background: p.validado ? "#e6f4f3" : "#F2E5C8", color: p.validado ? "#009D91" : "#064E3B" }}>
                  {p.validado && <BadgeCheck size={12} />}{p.validado ? "Validado" : "Sin validar"}
                </span>
                {p.ultimaValidacion && <div style={{ fontSize: 11, color: "#5a7566", marginTop: 4 }}>{p.ultimaValidacion}</div>}
              </td>
              <td style={{ padding: "11px 16px" }}>
                {isAdmin && (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={() => handleEdit(p)} aria-label="Editar" style={{ ...smallButton, background: "#F2E5C8", color: "#064E3B" }}><Edit2 size={14} /></button>
                    <button onClick={() => void handleDelete(p.id)} aria-label="Eliminar" style={{ ...smallButton, background: "#fee2e2", color: "#dc2626" }}><Trash2 size={14} /></button>
                  </div>
                )}
              </td>
            </>
          );
        }}
      />

      <SlideOver open={slideOpen} onClose={handleClose} title={isEdit ? "Editar proveedor" : "Nuevo proveedor"} width={520}>
        <div>
          {text("nombre", "Nombre *", "Nombre del proveedor")}
          {text("telefonos", "Teléfonos (separados por coma)", "+55 21 99999-9999")}
          {text("email", "Email", "contacto@dominio.com")}
          {text("instagram", "Instagram", "https://www.instagram.com/…")}
          {text("facebook", "Facebook", "https://www.facebook.com/…")}
          {text("otraRed", "Otra red", "https://…")}
          {text("sitioWeb", "Página web", "https://…")}
          <div style={fieldRow}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "#18372e" }}>
              <input type="checkbox" checked={form.validado} onChange={(e) => setField("validado", e.target.checked)} />
              Validado por rutabrasil
            </label>
            <div>
              <label style={labelStyle} htmlFor="prov-fecha">Última validación</label>
              <input id="prov-fecha" type="date" style={inputStyle} value={form.ultimaValidacion}
                onChange={(e) => setField("ultimaValidacion", e.target.value)} />
            </div>
          </div>

          <div style={{ margin: "16px 0" }}>
            <span style={labelStyle}>Servicios y valores</span>
            {form.servicios.map((s, i) => (
              <div key={i} style={{ border: "1px solid #e8e4da", borderRadius: 8, padding: 10, marginBottom: 8 }}>
                <input aria-label={`Servicio ${i + 1}`} style={{ ...inputStyle, marginBottom: 6 }} value={s.nombre} placeholder="Servicio"
                  onChange={(e) => setService(i, { nombre: e.target.value })} />
                <div style={{ display: "flex", gap: 6 }}>
                  <input aria-label={`Valor del servicio ${i + 1}`} style={{ ...inputStyle, width: 100 }} inputMode="decimal" value={s.valor} placeholder="Valor"
                    onChange={(e) => setService(i, { valor: e.target.value })} />
                  <select aria-label={`Moneda del servicio ${i + 1}`} style={{ ...inputStyle, width: 90 }} value={s.moneda}
                    onChange={(e) => setService(i, { moneda: e.target.value })}>
                    <option>BRL</option><option>USD</option><option>CLP</option>
                  </select>
                  <input aria-label={`Nota del servicio ${i + 1}`} style={inputStyle} value={s.nota} placeholder="Nota (qué incluye, vigencia)"
                    onChange={(e) => setService(i, { nota: e.target.value })} />
                  <button onClick={() => setField("servicios", form.servicios.filter((_, j) => j !== i))} aria-label={`Quitar servicio ${i + 1}`}
                    style={{ ...smallButton, background: "#fee2e2", color: "#dc2626" }}><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
            <button onClick={() => setField("servicios", [...form.servicios, emptyService()])}
              style={{ ...smallButton, background: "#F2E5C8", color: "#064E3B", fontWeight: 600 }}>Agregar servicio</button>
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle} htmlFor="prov-destino">Lugares que atiende ({form.placeIds.length})</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
              {form.placeIds.map((id) => (
                <button key={id} onClick={() => togglePlace(id)} aria-label={`Quitar ${placeName.get(id) ?? id}`}
                  style={{ ...smallButton, borderRadius: 20, background: "#064E3B", color: "white", fontSize: 12 }}>
                  {placeName.get(id) ?? id} ×
                </button>
              ))}
            </div>
            <select id="prov-destino" style={inputStyle} value={destinoId} onChange={(e) => setDestinoId(e.target.value)}>
              <option value="">Elige un destino para agregar lugares</option>
              {destinations.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
            </select>
            {destinoId && (
              <div style={{ maxHeight: 180, overflowY: "auto", border: "1px solid #e8e4da", borderRadius: 8, padding: 10, marginTop: 8 }}>
                {places.filter((p) => p.destinoId === destinoId).map((p) => (
                  <label key={p.id} style={{ display: "flex", gap: 8, fontSize: 13, padding: "3px 0", color: "#18372e" }}>
                    <input type="checkbox" checked={form.placeIds.includes(p.id)} onChange={() => togglePlace(p.id)} />{p.nombre}
                  </label>
                ))}
              </div>
            )}
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle} htmlFor="prov-notas">Notas</label>
            <textarea id="prov-notas" style={{ ...inputStyle, minHeight: 80, resize: "vertical" }} value={form.notas}
              onChange={(e) => setField("notas", e.target.value)} />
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
