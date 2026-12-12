import { useState } from "react";
import { Award } from "lucide-react";
import VenueMap from "./VenueMap";
import { FOOD_TIPO_BADGE, FOOD_TIPO_LABEL, mapsUrl, money, parseDescuentos, parseObject, parseStrings, safeUrl, type FoodVenue } from "./foodShared";

const label: React.CSSProperties = { fontSize: 11, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: ".05em", marginBottom: 4 };
const link: React.CSSProperties = { color: "#009D91", fontWeight: 600, textDecoration: "none" };
const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

function Field({ title, children }: { title: string; children: React.ReactNode }) {
  return <div style={{ borderTop: "1px solid #F2E5C8", padding: "10px 0" }}><div style={label}>{title}</div><div style={{ fontSize: 14, color: "#18372e" }}>{children}</div></div>;
}

function Thumb({ url, alt }: { url: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <a href={url} {...ext}>
      <img src={url} alt={alt} loading="lazy" onError={() => setFailed(true)} style={{ width: 96, height: 72, objectFit: "cover", borderRadius: 8, border: "1px solid #F2E5C8", display: "block" }} />
    </a>
  );
}

export default function FoodVenueDetail({ venue: v }: { venue: FoodVenue }) {
  const b = FOOD_TIPO_BADGE[v.tipo];
  const maps = mapsUrl(v);
  const tels = parseStrings(v.telefonosJson);
  const redes = Object.entries(parseObject(v.redesJson)).flatMap(([n, u]) => { const s = safeUrl(u); return s ? [[n, s] as const] : []; });
  const pagos = parseStrings(v.pagosJson);
  const platos = parseStrings(v.platosJson);
  const descuentos = parseDescuentos(v.descuentosJson);
  const premios = parseStrings(v.premiosJson);
  const imagenes = parseStrings(v.imagenesJson).flatMap((u) => { const s = safeUrl(u); return s ? [s] : []; });
  const fuentes = parseStrings(v.fuentesJson).flatMap((u) => { const s = safeUrl(u); return s ? [s] : []; });
  const web = safeUrl(v.sitioWeb);
  const reserva = safeUrl(v.reservaUrl);
  const menu = safeUrl(v.menuUrl);
  const precios = [["Desayuno", v.precioDesayunoBRL], ["Almuerzo", v.precioAlmuerzoBRL], ["Cena", v.precioCenaBRL]] as const;
  const preciosOk = precios.filter(([, p]) => p != null);
  const pill = (bg: string, color: string): React.CSSProperties => ({ padding: "2px 9px", borderRadius: 12, fontSize: 11, fontWeight: 700, background: bg, color });

  return (
    <div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
        <b style={{ color: "#064E3B", fontSize: 16 }}>{v.nombre}</b>
        {b && <span style={pill(b.bg, b.color)}>{FOOD_TIPO_LABEL[v.tipo] ?? v.tipo}</span>}
      </div>
      <div style={{ fontSize: 12, color: "#5a7566", marginBottom: 8 }}>
        {[v.cocina, v.sector, v.zona, v.ciudad].filter(Boolean).join(" · ")}
      </div>
      {v.descripcion && <Field title="Descripción">{v.descripcion}</Field>}
      {v.direccion && <Field title="Dirección">{v.direccion}{maps && <> · <a href={maps} {...ext} style={link}>Ver en mapa ↗</a></>}</Field>}
      <Field title="Ubicación">
        {typeof v.lat === "number" && typeof v.lon === "number"
          ? <VenueMap key={v.id} lat={v.lat} lon={v.lon} nombre={v.nombre} />
          : <span style={{ color: "#5a7566" }}>Este local aún no tiene coordenadas verificadas{maps ? <>: <a href={maps} {...ext} style={link}>búscalo por su dirección ↗</a></> : "."}</span>}
      </Field>
      {tels.length > 0 && <Field title="Teléfonos">{tels.map((t, i) => <span key={t}>{i > 0 && " · "}<a href={`tel:${t.replace(/[^\d+]/g, "")}`} style={link}>{t}</a></span>)}</Field>}
      {v.horarios && <Field title="Horarios"><span style={{ whiteSpace: "pre-line" }}>{v.horarios}</span></Field>}
      {(web || redes.length > 0 || reserva || menu) && (
        <Field title="Enlaces">
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
            {web && <a href={web} {...ext} style={link}>Sitio web ↗</a>}
            {redes.map(([n, u]) => <a key={n} href={u} {...ext} style={link}>{n} ↗</a>)}
            {reserva && <a href={reserva} {...ext} style={link}>Reserva online ↗</a>}
            {menu && <a href={menu} {...ext} style={link}>Carta / menú ↗</a>}
          </div>
        </Field>
      )}
      {pagos.length > 0 && <Field title="Medios de pago"><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{pagos.map((p) => <span key={p} style={pill("#F2E5C8", "#064E3B")}>{p}</span>)}</div></Field>}
      {platos.length > 0 && <Field title="Platos destacados"><ul style={{ margin: 0, paddingLeft: 18 }}>{platos.map((p) => <li key={p}>{p}</li>)}</ul></Field>}
      {(preciosOk.length > 0 || v.rangoPrecio) && (
        <Field title="Precio promedio por persona">
          {preciosOk.map(([n, p]) => <span key={n} style={{ marginRight: 14 }}>{n}: <b>{money(p)}</b></span>)}
          {v.rangoPrecio && <span style={pill("#e6f4f3", "#009D91")}>{v.rangoPrecio}</span>}
        </Field>
      )}
      {descuentos.length > 0 && <Field title="Días con descuento">{descuentos.map((d, i) => <div key={`${d.dia}-${i}`}><b>{d.dia}</b>{d.detalle && ` — ${d.detalle}`}</div>)}</Field>}
      {premios.length > 0 && (
        <Field title="Premios">
          {premios.map((p) => <div key={p} style={{ display: "flex", gap: 6, alignItems: "center" }}><Award size={16} color="#009D91" strokeWidth={2} />{p}</div>)}
        </Field>
      )}
      {imagenes.length > 0 && <Field title="Imágenes oficiales"><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{imagenes.map((u) => <Thumb key={u} url={u} alt={v.nombre} />)}</div></Field>}
      {fuentes.length > 0 && (
        <Field title="Fuentes">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 12 }}>
            {fuentes.map((u) => <a key={u} href={u} {...ext} style={link}>{new URL(u).hostname} ↗</a>)}
          </div>
        </Field>
      )}
      {v.verificadoEn && <div style={{ fontSize: 12, color: "#5a7566", borderTop: "1px solid #F2E5C8", paddingTop: 10 }}>Verificado el {String(v.verificadoEn).slice(0, 10)}</div>}
    </div>
  );
}
