import { useMemo, useState } from "react";
import type { Destination } from "../../../../types/schema";
import SlideOver from "../../../../components/ui/SlideOver";
import { selectStyle, inputStyle } from "../catalogShared";
import FoodVenueDetail from "./FoodVenueDetail";
import { FOOD_TIPOS, FOOD_TIPO_BADGE, FOOD_TIPO_LABEL, hasPremios, money, safeUrl, type FoodVenue } from "./foodShared";

const cardStyle: React.CSSProperties = { background: "white", borderRadius: 12, border: "1px solid #F2E5C8", padding: "16px 20px", flex: "1 1 150px", minWidth: 150 };
const bigNum: React.CSSProperties = { fontSize: 30, fontWeight: 800, color: "#064E3B", lineHeight: 1.1 };
const cardLabel: React.CSSProperties = { fontSize: 11, fontWeight: 700, color: "#5a7566", textTransform: "uppercase", letterSpacing: ".06em" };
const th: React.CSSProperties = { padding: "10px 12px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: ".05em" };
const td: React.CSSProperties = { padding: "9px 12px", fontSize: 13, color: "#18372e" };
const filterLabel: React.CSSProperties = { fontSize: 11, fontWeight: 700, color: "#5a7566", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 4 };
const SIN_ZONA = "Sin zona";
const SIN_SECTOR = "Sin sector";

interface Row { key: string; label: string; venues: FoodVenue[] }
interface Open { title: string; venues: FoodVenue[] }

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const zonaOf = (v: FoodVenue) => v.zona?.trim() || SIN_ZONA;
const sectorOf = (v: FoodVenue) => v.sector?.trim() || SIN_SECTOR;
const sortEs = (a: string, b: string) => a.localeCompare(b, "es");

export default function FoodSection({ venues, dests, loading }: { venues: FoodVenue[]; dests: Destination[]; loading: boolean }) {
  const [destId, setDestId] = useState("");
  const [zona, setZona] = useState("");
  const [sector, setSector] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Open | null>(null);
  const [selected, setSelected] = useState<FoodVenue | null>(null);

  const cityName = (v: FoodVenue) => dests.find((d) => d.id === v.destinoId)?.nombre ?? v.ciudad ?? "Sin ciudad";

  const cities = useMemo(
    () => [...new Map(venues.map((v) => [v.destinoId, dests.find((d) => d.id === v.destinoId)?.nombre ?? v.ciudad ?? "Sin ciudad"])).entries()]
      .sort((a, b) => sortEs(a[1], b[1])),
    [venues, dests],
  );
  const inCity = useMemo(() => venues.filter((v) => !destId || v.destinoId === destId), [venues, destId]);
  const zonas = useMemo(() => [...new Set(inCity.map(zonaOf))].sort(sortEs), [inCity]);
  const inZone = useMemo(() => inCity.filter((v) => !zona || zonaOf(v) === zona), [inCity, zona]);
  const sectores = useMemo(() => [...new Set(inZone.map(sectorOf))].sort(sortEs), [inZone]);

  const filtered = useMemo(() => {
    const nq = norm(q.trim());
    return inZone.filter((v) =>
      (!sector || sectorOf(v) === sector) &&
      (!nq || [v.nombre, v.cocina, v.sector].some((f) => norm(f).includes(nq))));
  }, [inZone, sector, q]);

  const tiposEnUso = FOOD_TIPOS.filter((t) => filtered.some((v) => v.tipo === t));
  const multiCity = new Set(filtered.map((v) => v.destinoId)).size > 1;

  const rows: Row[] = useMemo(() => {
    const m = new Map<string, Row>();
    filtered.forEach((v) => {
      const byZone = !zona;
      const key = byZone ? `${v.destinoId}|${zonaOf(v)}` : sectorOf(v);
      const lbl = byZone ? (multiCity ? `${zonaOf(v)} · ${cityName(v)}` : zonaOf(v)) : sectorOf(v);
      const prev = m.get(key);
      m.set(key, { key, label: lbl, venues: [...(prev?.venues ?? []), v] });
    });
    return [...m.values()].sort((a, b) => b.venues.length - a.venues.length || sortEs(a.label, b.label));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, zona, multiCity, dests]);

  const conReserva = filtered.filter((v) => safeUrl(v.reservaUrl)).length;
  const conPremios = filtered.filter(hasPremios).length;
  const cenas = filtered.map((v) => v.precioCenaBRL).filter((n): n is number => typeof n === "number");
  const cenaMedia = cenas.length ? cenas.reduce((s, n) => s + n, 0) / cenas.length : null;

  const openList = (title: string, list: FoodVenue[]) => { if (list.length) { setSelected(null); setOpen({ title, venues: list }); } };
  const close = () => { setOpen(null); setSelected(null); };
  const dash = <span style={{ color: "#d1cdc2" }}>—</span>;

  return (
    <div style={{ marginTop: 32 }}>
      <h2 style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 700, color: "#064E3B", fontFamily: "Poppins, sans-serif" }}>Gastronomía y vida nocturna</h2>

      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 16, alignItems: "flex-end" }}>
        <div><div style={filterLabel}>Ciudad</div>
          <select style={selectStyle} value={destId} onChange={(e) => { setDestId(e.target.value); setZona(""); setSector(""); }}>
            <option value="">Todas</option>
            {cities.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
          </select></div>
        <div><div style={filterLabel}>Zona</div>
          <select style={selectStyle} value={zona} onChange={(e) => { setZona(e.target.value); setSector(""); }}>
            <option value="">Todas</option>
            {zonas.map((z) => <option key={z} value={z}>{z}</option>)}
          </select></div>
        <div><div style={filterLabel}>Sector</div>
          <select style={selectStyle} value={sector} onChange={(e) => setSector(e.target.value)} disabled={!zona}>
            <option value="">Todos</option>
            {sectores.map((s) => <option key={s} value={s}>{s}</option>)}
          </select></div>
        <div style={{ flex: "1 1 200px", maxWidth: 320 }}><div style={filterLabel}>Buscar</div>
          <input style={inputStyle} placeholder="Nombre, cocina o sector" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>

      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 20 }}>
        <div style={cardStyle}><div style={cardLabel}>Locales</div><div style={bigNum}>{filtered.length}</div></div>
        <div style={cardStyle}><div style={cardLabel}>Con reserva online</div><div style={bigNum}>{conReserva}</div></div>
        <div style={cardStyle}><div style={cardLabel}>Con premios</div><div style={bigNum}>{conPremios}</div></div>
        <div style={cardStyle}><div style={cardLabel}>Precio medio cena</div><div style={bigNum}>{money(cenaMedia)}</div></div>
      </div>

      <div style={{ background: "white", borderRadius: 12, border: "1px solid #F2E5C8", overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ background: "#F2E5C8" }}>
              <th style={th}>{zona ? "Sector" : "Zona"}</th>
              {tiposEnUso.map((t) => <th key={t} style={{ ...th, textAlign: "center" }}>{FOOD_TIPO_LABEL[t]}</th>)}
              <th style={{ ...th, textAlign: "center" }}>Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.key} style={{ borderTop: "1px solid #F2E5C8", background: i % 2 === 0 ? "white" : "#fffdf8" }}>
                <td style={{ ...td, fontWeight: 600, color: "#064E3B" }}>{r.label}</td>
                {tiposEnUso.map((t) => {
                  const list = r.venues.filter((v) => v.tipo === t);
                  const b = FOOD_TIPO_BADGE[t];
                  return (
                    <td key={t} style={{ ...td, textAlign: "center", ...(list.length ? { cursor: "pointer" } : {}) }}
                      onClick={() => openList(`${r.label} · ${FOOD_TIPO_LABEL[t]}`, list)}
                      title={list.length ? `Ver ${list.length} ${FOOD_TIPO_LABEL[t]}` : undefined}>
                      {list.length ? <span style={{ padding: "2px 9px", borderRadius: 12, fontSize: 12, fontWeight: 700, background: b.bg, color: b.color }}>{list.length}</span> : dash}
                    </td>
                  );
                })}
                <td style={{ ...td, textAlign: "center", fontWeight: 700, cursor: "pointer" }} onClick={() => openList(`${r.label} · Locales`, r.venues)} title={`Ver locales de ${r.label}`}>
                  <span style={{ textDecoration: "underline", textDecorationColor: "#cbd5cc", textUnderlineOffset: 3 }}>{r.venues.length}</span>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={tiposEnUso.length + 2} style={{ padding: 32, textAlign: "center", color: "#5a7566" }}>
                {loading ? "Cargando locales..." : "Aún no hay locales cargados para este filtro."}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      <SlideOver open={!!open} onClose={close} title={selected ? selected.nombre : open?.title ?? ""} width={540}>
        {open && (selected ? (
          <div>
            <button onClick={() => setSelected(null)} style={{ background: "none", border: "none", padding: 0, marginBottom: 12, cursor: "pointer", color: "#009D91", fontWeight: 700, fontSize: 13, fontFamily: "inherit" }}>← Volver</button>
            <FoodVenueDetail venue={selected} />
          </div>
        ) : (
          <div style={{ fontSize: 14, color: "#18372e" }}>
            <p style={{ margin: "0 0 12px", color: "#5a7566" }}>{open.venues.length} {open.venues.length === 1 ? "local" : "locales"}.</p>
            {open.venues.map((v) => {
              const b = FOOD_TIPO_BADGE[v.tipo];
              return (
                <div key={v.id} onClick={() => setSelected(v)} style={{ borderTop: "1px solid #F2E5C8", padding: "10px 0", cursor: "pointer" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                    <b style={{ color: "#064E3B" }}>{v.nombre}</b>
                    {b && <span style={{ padding: "2px 9px", borderRadius: 12, fontSize: 11, fontWeight: 700, background: b.bg, color: b.color }}>{FOOD_TIPO_LABEL[v.tipo]}</span>}
                  </div>
                  <div style={{ fontSize: 12, color: "#5a7566", marginTop: 3 }}>
                    {[v.sector, v.cocina, v.rangoPrecio].filter(Boolean).join(" · ") || "Sin más datos"}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </SlideOver>
    </div>
  );
}
