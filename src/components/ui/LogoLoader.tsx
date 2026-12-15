// Logo animado de carga. El archivo es una sola imagen (principal_oscuro), así que se muestra dos veces
// recortada: arriba el emblema (tucán, sol, hoja y ola) que sube desde abajo con fade, y abajo el nombre,
// que aparece cuando el tucán llega. Con "reducir movimiento" queda quieto.

const LOGO = "/logo-loading.png";
const CUT = "61.6%"; // línea que separa el emblema del nombre dentro de la imagen (727 × 457)
const EDGE = "1.8%"; // se recorta el borde redondeado del recuadro para que el logo se funda con el fondo

export default function LogoLoader({ width = 320, label = "Cargando Ruta Brasil" }: { width?: number; label?: string }) {
  const layer = (clip: string, animation: string): React.CSSProperties => ({
    position: "absolute", inset: 0, width: "100%", height: "100%", clipPath: clip, animation, opacity: 0,
  });
  return (
    <div role="status" aria-label={label} style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
      <style>{`
        @keyframes rb-logo-emblem {
          0% { opacity: 0; transform: translateY(34px) }
          28% { opacity: 1; transform: translateY(0) }
          84% { opacity: 1; transform: translateY(0) }
          100% { opacity: 0; transform: translateY(-14px) }
        }
        @keyframes rb-logo-name {
          0%, 24% { opacity: 0; transform: translateY(8px) }
          44% { opacity: 1; transform: translateY(0) }
          84% { opacity: 1; transform: translateY(0) }
          100% { opacity: 0; transform: translateY(0) }
        }
        @keyframes rb-logo-bar { 0% { transform: translateX(-100%) } 100% { transform: translateX(260%) } }
        @media (prefers-reduced-motion: reduce) {
          .rb-logo-layer { animation: none !important; opacity: 1 !important; transform: none !important }
          .rb-logo-bar { animation: none !important; transform: none !important }
        }
      `}</style>
      <div style={{ position: "relative", width, aspectRatio: "727 / 457" }}>
        <img className="rb-logo-layer" src={LOGO} alt="" draggable={false}
          style={layer(`inset(${EDGE} ${EDGE} calc(100% - ${CUT}) ${EDGE})`, "rb-logo-emblem 3.4s cubic-bezier(.22,.8,.3,1) infinite")} />
        <img className="rb-logo-layer" src={LOGO} alt="" draggable={false}
          style={layer(`inset(${CUT} ${EDGE} ${EDGE} ${EDGE})`, "rb-logo-name 3.4s ease-out infinite")} />
      </div>
      {/* Barra de progreso indeterminada */}
      <div aria-hidden="true" style={{ width: width * 0.45, height: 4, borderRadius: 2, background: "rgba(255,255,255,.14)", overflow: "hidden" }}>
        <div className="rb-logo-bar" style={{ width: "38%", height: "100%", borderRadius: 2, background: "linear-gradient(90deg,#009D91,#FFC928)", animation: "rb-logo-bar 1.5s ease-in-out infinite" }} />
      </div>
    </div>
  );
}
