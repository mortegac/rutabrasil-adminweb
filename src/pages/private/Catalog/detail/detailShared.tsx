// Piezas visuales y helpers compartidos por PlaceDetail, ActivityDetail y PriceDetail
// (mismo modelo que Gastronomía: food/FoodVenueDetail.tsx).
import { useState } from "react";
import { Check, Copy, MapPin } from "lucide-react";
import VenueMap from "../food/VenueMap";
import { parseObject, parseStrings, safeUrl } from "../food/foodShared";

export const labelCss: React.CSSProperties = { fontSize: 11, fontWeight: 700, color: "#064E3B", textTransform: "uppercase", letterSpacing: ".05em", marginBottom: 4 };
export const linkCss: React.CSSProperties = { color: "#009D91", fontWeight: 600, textDecoration: "none" };
export const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

export const PLACE_TIPO_LABEL: Record<string, string> = { PLAYA: "Playa", SECTOR: "Sector", MUSEO: "Museo", ATRACCION: "Atracción", PARQUE: "Parque" };
export const ACTIVITY_TIPO_LABEL: Record<string, string> = { ENTRADA: "Entrada", TOUR: "Tour", AVENTURA: "Aventura", GASTRONOMIA: "Gastronomía", EVENTO: "Evento" };
export const TEMPORADA_LABEL: Record<string, string> = { BAJA: "Temporada baja", ALTA: "Temporada alta" };

export function pill(bg: string, color: string): React.CSSProperties {
  return { padding: "2px 9px", borderRadius: 12, fontSize: 11, fontWeight: 700, background: bg, color };
}

export function Field({ title, children }: { title: string; children: React.ReactNode }) {
  return <div style={{ borderTop: "1px solid #F2E5C8", padding: "10px 0" }}><div style={labelCss}>{title}</div><div style={{ fontSize: 14, color: "#18372e" }}>{children}</div></div>;
}

export function Thumb({ url, alt }: { url: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <a href={url} {...ext}>
      <img src={url} alt={alt} loading="lazy" onError={() => setFailed(true)} style={{ width: 96, height: 72, objectFit: "cover", borderRadius: 8, border: "1px solid #F2E5C8", display: "block" }} />
    </a>
  );
}

export function CopyValue({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => undefined);
  };
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, marginRight: 16 }}>
      <span style={{ color: "#5a7566" }}>{label}:</span>
      <code style={{ userSelect: "all", fontSize: 13 }}>{value}</code>
      <button type="button" onClick={copy} aria-label={`Copiar ${label.toLowerCase()}`} title={`Copiar ${label.toLowerCase()}`}
        style={{ background: "none", border: "none", padding: 2, cursor: "pointer", display: "inline-flex", color: "#009D91" }}>
        {done ? <Check size={14} strokeWidth={2} /> : <Copy size={14} strokeWidth={2} />}
      </button>
    </span>
  );
}

export interface GeoInfo { lat?: number | null; lon?: number | null; direccion?: string | null; nombre: string; ciudad?: string | null }

export function googleMapsUrl(g: GeoInfo): string | null {
  if (typeof g.lat === "number" && typeof g.lon === "number") return `https://www.google.com/maps/search/?api=1&query=${g.lat},${g.lon}`;
  const q = [g.direccion || g.nombre, g.ciudad].filter(Boolean).join(" ").trim();
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null;
}

/** Bloque de ubicación: mapa Leaflet (o aviso), lat/lon copiables y enlace a Google Maps. */
export function LocationBlock({ geo, title = "Ubicación" }: { geo: GeoInfo; title?: string }) {
  const maps = googleMapsUrl(geo);
  const hasCoords = typeof geo.lat === "number" && typeof geo.lon === "number";
  return (
    <Field title={title}>
      {hasCoords
        ? <VenueMap key={`${geo.lat},${geo.lon}`} lat={geo.lat as number} lon={geo.lon as number} nombre={geo.nombre} />
        : <span style={{ color: "#5a7566" }}>Este registro aún no tiene coordenadas verificadas{maps ? <>: <a href={maps} {...ext} style={linkCss}>búscalo por su nombre y ciudad ↗</a></> : "."}</span>}
      {hasCoords && (
        <div style={{ marginTop: 8 }}>
          <CopyValue label="Latitud" value={String(geo.lat)} />
          <CopyValue label="Longitud" value={String(geo.lon)} />
        </div>
      )}
      {maps && (
        <div style={{ marginTop: 6 }}>
          <a href={maps} {...ext} style={{ ...linkCss, display: "inline-flex", alignItems: "center", gap: 5 }}><MapPin size={14} strokeWidth={2} /> Abrir en Google Maps</a>
        </div>
      )}
    </Field>
  );
}

export function Header({ nombre, badge, sub }: { nombre: string; badge?: { text: string; bg: string; color: string } | null; sub?: string }) {
  return (
    <>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
        <b style={{ color: "#064E3B", fontSize: 16 }}>{nombre}</b>
        {badge && <span style={pill(badge.bg, badge.color)}>{badge.text}</span>}
      </div>
      {sub && <div style={{ fontSize: 12, color: "#5a7566", marginBottom: 8 }}>{sub}</div>}
    </>
  );
}

export function Phones({ json }: { json: unknown }) {
  const tels = parseStrings(json);
  if (tels.length === 0) return null;
  return <Field title="Teléfonos">{tels.map((t, i) => <span key={t}>{i > 0 && " · "}<a href={`tel:${t.replace(/[^\d+]/g, "")}`} style={linkCss}>{t}</a></span>)}</Field>;
}

export function Links({ links }: { links: { label: string; url: unknown }[] }) {
  const ok = links.flatMap((l) => { const u = safeUrl(l.url); return u ? [{ label: l.label, url: u }] : []; });
  if (ok.length === 0) return null;
  return (
    <Field title="Enlaces">
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
        {ok.map((l) => <a key={`${l.label}-${l.url}`} href={l.url} {...ext} style={linkCss}>{l.label} ↗</a>)}
      </div>
    </Field>
  );
}

export function socialLinks(json: unknown): { label: string; url: string }[] {
  return Object.entries(parseObject(json)).flatMap(([label, u]) => { const url = safeUrl(u); return url ? [{ label, url }] : []; });
}

export function Images({ json, alt }: { json: unknown; alt: string }) {
  const imgs = parseStrings(json).flatMap((u) => { const s = safeUrl(u); return s ? [s] : []; });
  if (imgs.length === 0) return null;
  return <Field title="Imágenes"><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{imgs.map((u) => <Thumb key={u} url={u} alt={alt} />)}</div></Field>;
}

export function Sources({ json }: { json: unknown }) {
  const urls = parseStrings(json).flatMap((u) => { const s = safeUrl(u); return s ? [s] : []; });
  if (urls.length === 0) return null;
  return (
    <Field title="Fuentes">
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 12 }}>
        {urls.map((u) => <a key={u} href={u} {...ext} style={linkCss}>{new URL(u).hostname} ↗</a>)}
      </div>
    </Field>
  );
}

export function Verified({ value }: { value?: string | null }) {
  if (!value) return null;
  return <div style={{ fontSize: 12, color: "#5a7566", borderTop: "1px solid #F2E5C8", paddingTop: 10 }}>Verificado el {String(value).slice(0, 10)}</div>;
}
