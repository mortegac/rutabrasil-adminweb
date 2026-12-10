// Pantalla de carga mostrada mientras se restaura la sesión de Cognito.
// Evita el flash del login y la pérdida de ruta al refrescar el navegador.

export default function SplashScreen() {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "#064E3B",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 24,
        zIndex: 9999,
      }}
    >
      <style>{`
        @keyframes rb-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-10px) } }
        @keyframes rb-wave { to { stroke-dashoffset: -60 } }
        @keyframes rb-dot { 0%,80%,100% { opacity: .25 } 40% { opacity: 1 } }
      `}</style>

      {/* Tucán en línea minimalista sobre su rama, flotando */}
      <svg
        width="120"
        height="120"
        viewBox="0 0 80 80"
        fill="none"
        stroke="#FFC928"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ animation: "rb-float 2.4s ease-in-out infinite" }}
        role="img"
        aria-label="Cargando Ruta Brasil"
      >
        {/* pico */}
        <path d="M34 26 C22 23 10 28 6 36 c9 5 21 5 28 1" />
        {/* cabeza y cuerpo */}
        <path d="M34 26 c1 -6 6 -10 12 -10 10 0 16 8 16 18 0 13 -9 22 -21 22 h-4 c-2 0 -3 -2 -2 -4 l4 -7" />
        {/* pecho */}
        <path d="M34 37 c2 7 7 11 13 11" />
        {/* ojo */}
        <circle cx="45" cy="23" r="2" fill="#FFC928" stroke="none" />
        {/* patas y rama */}
        <path d="M40 56 v10 M47 55 v11" />
        <path d="M18 68 h44" stroke="#009D91" />
      </svg>

      {/* Ola animada */}
      <svg width="140" height="16" viewBox="0 0 140 16" fill="none" aria-hidden="true">
        <path
          d="M4 8 q7 -6 15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0 t15 0"
          stroke="#009D91"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="30 15"
          style={{ animation: "rb-wave 1.6s linear infinite" }}
        />
      </svg>

      <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
        <span style={{ color: "white", fontWeight: 700, fontSize: 18, letterSpacing: "0.04em" }}>
          rutabrasil<span style={{ color: "#FFC928" }}>.co</span>
        </span>
        <span aria-hidden="true" style={{ display: "inline-flex", gap: 4 }}>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: "#FFC928",
                animation: `rb-dot 1.2s ${i * 0.2}s infinite`,
              }}
            />
          ))}
        </span>
      </div>
    </div>
  );
}
