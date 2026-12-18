import { useRouteError, isRouteErrorResponse } from "react-router-dom";

const RELOAD_KEY = "rb-chunk-reload";

/** Error de carga de un módulo (lazy) típico tras un nuevo despliegue. */
export function isChunkError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? "");
  return /dynamically imported module|Importing a module script failed|Loading chunk|error loading dynamically/i.test(msg);
}

/** Recarga una sola vez (evita bucles) para tomar la versión nueva. */
export function reloadOnce(): boolean {
  if (sessionStorage.getItem(RELOAD_KEY)) return false;
  sessionStorage.setItem(RELOAD_KEY, "1");
  window.location.reload();
  return true;
}

export default function RouteError() {
  const error = useRouteError();
  const chunk = isChunkError(error);
  if (chunk && reloadOnce()) return null;

  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : "Error desconocido";

  const retry = () => {
    sessionStorage.removeItem(RELOAD_KEY);
    window.location.reload();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-cream px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg border border-sand">
        <img src="/logo-horizontal.png" alt="Ruta Brasil" className="mx-auto mb-6 h-10 w-auto" />
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-sand">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#064E3B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-3-6.7" />
            <path d="M21 4v5h-5" />
          </svg>
        </div>
        <h1 className="font-heading text-xl font-extrabold text-brand">
          {chunk ? "Hay una versión nueva del panel" : "Algo salió mal"}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {chunk
            ? "Actualizamos el panel mientras lo tenías abierto. Recarga para continuar."
            : "No pudimos mostrar esta página. Puedes reintentar o volver al inicio."}
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button onClick={retry} className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-light">
            {chunk ? "Recargar panel" : "Reintentar"}
          </button>
          <a href="/panel" className="rounded-full border border-brand px-5 py-2.5 text-sm font-bold text-brand hover:bg-sand">
            Ir al inicio
          </a>
        </div>
        {!chunk && (
          <details className="mt-5 text-left text-xs text-muted">
            <summary className="cursor-pointer">Detalle técnico</summary>
            <code className="mt-2 block break-words rounded bg-cream p-2">{detail}</code>
          </details>
        )}
      </div>
    </div>
  );
}
