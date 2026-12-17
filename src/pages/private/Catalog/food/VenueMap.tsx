// Mapa del local con MapLibre GL sobre teselas vectoriales de OpenFreeMap (gratis, sin API key,
// datos de OpenStreetMap con esquema OpenMapTiles). Estilo «liberty»: tierra crema, agua azul, rutas naranjas.
// La atribución (OpenFreeMap · OpenMapTiles · OpenStreetMap) la pinta el propio estilo: no quitarla.
import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

const STYLE = "https://tiles.openfreemap.org/styles/liberty";

export default function VenueMap({ lat, lon, nombre }: { lat: number; lon: number; nombre: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const map = new maplibregl.Map({ container: ref.current, style: STYLE, center: [lon, lat], zoom: 15.5, cooperativeGestures: true });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    // Marcador vectorial propio (sin imágenes externas). El nombre va como texto, nunca como HTML.
    const pin = document.createElement("div");
    pin.style.cssText = "width:20px;height:20px;border-radius:50%;background:#064E3B;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)";
    const label = document.createElement("span");
    label.textContent = nombre;
    new maplibregl.Marker({ element: pin })
      .setLngLat([lon, lat])
      .setPopup(new maplibregl.Popup({ offset: 14, closeButton: false }).setDOMContent(label))
      .addTo(map);
    // El panel lateral entra con animación: recalcular el tamaño cuando termine
    const timer = setTimeout(() => map.resize(), 350);
    return () => { clearTimeout(timer); map.remove(); };
  }, [lat, lon, nombre]);

  return (
    <div>
      <div ref={ref} role="img" aria-label={`Mapa de ${nombre}`} style={{ width: "100%", height: 260, border: "1px solid #F2E5C8", borderRadius: 10, isolation: "isolate", overflow: "hidden" }} />
      <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: "#009D91", fontWeight: 600, textDecoration: "none" }}>
        Ampliar mapa ↗
      </a>
    </div>
  );
}
