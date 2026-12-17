// Mapa del local con Leaflet (gratis) sobre teselas de OpenStreetMap, sin API key.
// El crédito "© OpenStreetMap" es obligatorio por su licencia: no quitarlo.
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export default function VenueMap({ lat, lon, nombre }: { lat: number; lon: number; nombre: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const map = L.map(ref.current, { scrollWheelZoom: false }).setView([lat, lon], 17);
    map.attributionControl.setPrefix(false);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    }).addTo(map);
    // Marcador vectorial: evita las imágenes por defecto de Leaflet, que Vite no resuelve
    L.circleMarker([lat, lon], { radius: 9, color: "#ffffff", weight: 3, fillColor: "#064E3B", fillOpacity: 1 }).addTo(map).bindTooltip(Object.assign(document.createElement("span"), { textContent: nombre }));
    // El panel lateral entra con animación: recalcular el tamaño cuando termine
    const timer = setTimeout(() => map.invalidateSize(), 350);
    return () => { clearTimeout(timer); map.remove(); };
  }, [lat, lon, nombre]);

  return (
    <div>
      <div ref={ref} role="img" aria-label={`Mapa de ${nombre}`} style={{ width: "100%", height: 260, border: "1px solid #F2E5C8", borderRadius: 10, isolation: "isolate" }} />
      <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: "#009D91", fontWeight: 600, textDecoration: "none" }}>
        Ampliar mapa ↗
      </a>
    </div>
  );
}
