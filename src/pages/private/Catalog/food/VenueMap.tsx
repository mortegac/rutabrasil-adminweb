// Mapa del local con el visor embebido de OpenStreetMap (gratis, sin API key ni
// librerías). El marcador va en la coordenada guardada del recinto.
const DELTA = 0.003; // ≈ 300 m a cada lado: se ven las calles cercanas

export default function VenueMap({ lat, lon, nombre }: { lat: number; lon: number; nombre: string }) {
  const bbox = [lon - DELTA, lat - DELTA, lon + DELTA, lat + DELTA].map((n) => n.toFixed(6)).join(",");
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat},${lon}`;
  return (
    <div>
      <iframe
        title={`Mapa de ${nombre}`}
        src={src}
        loading="lazy"
        style={{ width: "100%", height: 260, border: "1px solid #F2E5C8", borderRadius: 10, display: "block" }}
      />
      <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: "#009D91", fontWeight: 600, textDecoration: "none" }}>
        Ampliar mapa ↗
      </a>
    </div>
  );
}
