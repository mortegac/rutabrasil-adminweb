// Iconos SVG outline propios (trazo 2px, extremos redondeados, sin relleno) para cada tipo de lugar.
// Se dibujan con Path2D sobre canvas para registrarlos como imágenes del mapa y en las tarjetas.
export const PIN_BLUE = "#1d6fd8";

export const TIPO_LABEL: Record<string, string> = {
  PLAYA: "Playa", SECTOR: "Sector", MUSEO: "Museo", ATRACCION: "Atracción", PARQUE: "Parque",
};

const MAP_PIN = "M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z M9 10a3 3 0 1 0 6 0a3 3 0 1 0 -6 0";
export const TIPO_PATH: Record<string, string> = {
  PLAYA: "M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1",
  SECTOR: MAP_PIN,
  MUSEO: "M3 22h18 M6 18v-7 M10 18v-7 M14 18v-7 M18 18v-7 M12 2l8 5H4Z",
  ATRACCION: "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z",
  PARQUE: "M12 22v-7 M12 15a5 5 0 0 0 5-5 5 5 0 0 0-1.5-3.5A4 4 0 0 0 12 2a4 4 0 0 0-3.5 4.5A5 5 0 0 0 7 10a5 5 0 0 0 5 5Z",
};
export const pathFor = (tipo?: string | null) => (tipo && TIPO_PATH[tipo]) || MAP_PIN;
export const iconId = (tipo?: string | null) => `pin-${tipo && TIPO_PATH[tipo] ? tipo : "SECTOR"}`;

/** Círculo azul con borde blanco e icono outline blanco, listo para map.addImage. */
export function renderPinImage(tipo: string, size = 40, ratio = 2): ImageData | null {
  const px = size * ratio;
  const c = document.createElement("canvas");
  c.width = px; c.height = px;
  const g = c.getContext("2d");
  if (!g) return null;
  g.scale(ratio, ratio);
  g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 3; g.shadowOffsetY = 1;
  g.fillStyle = "#fff"; g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 3, 0, Math.PI * 2); g.fill();
  g.shadowColor = "transparent";
  g.fillStyle = PIN_BLUE; g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 5, 0, Math.PI * 2); g.fill();
  const s = (size * 0.5) / 24;
  g.translate(size / 2 - 12 * s, size / 2 - 12 * s); g.scale(s, s);
  g.strokeStyle = "#fff"; g.lineWidth = 2; g.lineCap = "round"; g.lineJoin = "round";
  g.stroke(new Path2D(pathFor(tipo)));
  return g.getImageData(0, 0, px, px);
}

/** Icono SVG como elemento DOM (sin innerHTML). */
export function svgIcon(tipo: string | null | undefined, size: number, color: string): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("width", String(size)); svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none"); svg.setAttribute("stroke", color); svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("stroke-linejoin", "round"); svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(ns, "path");
  p.setAttribute("d", pathFor(tipo));
  svg.appendChild(p);
  return svg;
}
