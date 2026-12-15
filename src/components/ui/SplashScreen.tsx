import LogoLoader from "./LogoLoader";

// Pantalla de carga mostrada mientras se restaura la sesión de Cognito.
// Evita el flash del login y la pérdida de ruta al refrescar el navegador.
// El fondo coincide con el verde del propio logo para que no se vea el recuadro.

export default function SplashScreen() {
  return (
    <div style={{ position: "fixed", inset: 0, background: "#024030", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 }}>
      <LogoLoader width={Math.min(360, typeof window === "undefined" ? 360 : window.innerWidth - 48)} />
    </div>
  );
}
