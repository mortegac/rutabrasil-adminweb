import { ExternalLink, Pencil } from "lucide-react";
import SlideOver from "../../../../components/ui/SlideOver";
import { MODO_LABEL, TIPO_PARADA_LABEL, mapsUrl, osmEmbedUrl, type Catalog, type Stop } from "./transportLib";

const row: React.CSSProperties = { display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0", borderBottom: "1px solid #f0ece0", fontSize: 13 };
const lbl: React.CSSProperties = { color: "#5a7566", fontWeight: 700, textTransform: "uppercase", fontSize: 11, letterSpacing: "0.05em" };
const link: React.CSSProperties = { color: "#009D91", display: "inline-flex", alignItems: "center", gap: 4, textDecoration: "none" };

/** Ficha de una parada: clasificación, coordenadas, mapa, enlace a Google Maps y líneas que pasan por ella. */
export default function StopDetail({ stop, data, isAdmin, onClose, onEdit }: { stop: Stop | null; data: Catalog; isAdmin: boolean; onClose: () => void; onEdit: (s: Stop) => void }) {
  const lines = stop ? data.lineStops.filter((l) => l.stopId === stop.id).flatMap((l) => data.lines.filter((x) => x.id === l.lineId)) : [];
  const gm = stop ? mapsUrl(stop.lat, stop.lon) : null;
  const osm = stop ? osmEmbedUrl(stop.lat, stop.lon) : null;
  const near = stop ? (() => { try { return (JSON.parse(stop.integracionesJson ?? "[]") as string[]).map((c) => data.stops.find((s) => s.codigo === c)?.nombre ?? c); } catch { return []; } })() : [];
  const R = (k: string, v: React.ReactNode) => <div style={row}><span style={lbl}>{k}</span><span style={{ textAlign: "right" }}>{v ?? "—"}</span></div>;
  return (
    <SlideOver open={!!stop} onClose={onClose} title={stop?.nombre ?? "Parada"} width={520}>
      {stop && (
        <div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 700, background: "#064E3B", color: "white" }}>{MODO_LABEL[stop.modo ?? ""] ?? "Sin medio"}</span>
            <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 700, background: "#F2E5C8", color: "#064E3B" }}>{TIPO_PARADA_LABEL[stop.tipoParada ?? ""] ?? "Sin tipo"}</span>
            <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 700, background: "#e6f4f3", color: "#009D91" }}>{stop.zona ?? "Sin zona"}</span>
          </div>
          {osm ? (
            <iframe title={`Mapa de ${stop.nombre}`} src={osm} loading="lazy" style={{ width: "100%", height: 260, border: "1px solid #e8e4da", borderRadius: 10 }} />
          ) : (
            <p style={{ padding: 16, background: "#faf6ed", borderRadius: 10, color: "#5a7566", fontSize: 13 }}>Esta parada aún no tiene coordenadas, por eso no se puede mostrar el mapa. Agrégalas con «Editar».</p>
          )}
          <div style={{ display: "flex", gap: 16, margin: "10px 0 14px", fontSize: 13 }}>
            {gm && <a href={gm} target="_blank" rel="noopener noreferrer" style={link}><ExternalLink size={13} />Abrir en Google Maps</a>}
            {stop.fuenteUrl && <a href={stop.fuenteUrl} target="_blank" rel="noopener noreferrer" style={link}><ExternalLink size={13} />Fuente</a>}
          </div>
          {R("Latitud", stop.lat?.toFixed(5))}
          {R("Longitud", stop.lon?.toFixed(5))}
          {R("Origen de las coordenadas", stop.coordenadasFuente ? (stop.coordenadasFuenteUrl ? <a href={stop.coordenadasFuenteUrl} target="_blank" rel="noopener noreferrer" style={link}>{stop.coordenadasFuente}</a> : stop.coordenadasFuente) : null)}
          {R("Coordenadas verificadas", stop.coordenadasVerificadas ? "Sí" : "Sin verificar")}
          {R("Barrio", stop.barrio)}
          {R("Dirección", stop.direccion)}
          {R("Accesible", stop.accesible == null ? null : stop.accesible ? "Sí" : "No")}
          {R("Código", stop.codigo)}
          {R("Verificado", stop.verificadoEn)}
          {near.length > 0 && R("Combina con", near.join(", "))}
          {stop.notas && <p style={{ fontSize: 13, color: "#18372e" }}>{stop.notas}</p>}
          <h3 style={{ margin: "18px 0 8px", fontSize: 15, color: "#064E3B" }}>Líneas que pasan ({lines.length})</h3>
          {lines.length === 0 ? <p style={{ fontSize: 13, color: "#5a7566" }}>Ninguna línea asignada.</p> : (
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>{lines.map((l) => <li key={l.id}>{l.nombre} <span style={{ color: "#5a7566" }}>· {data.operators.find((o) => o.id === l.operatorId)?.nombre ?? ""}</span></li>)}</ul>
          )}
          {isAdmin && <button type="button" onClick={() => onEdit(stop)} style={{ marginTop: 20, display: "inline-flex", alignItems: "center", gap: 8, padding: "10px 18px", background: "#FFC928", color: "#064E3B", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700 }}><Pencil size={14} />Editar parada</button>}
        </div>
      )}
    </SlideOver>
  );
}
