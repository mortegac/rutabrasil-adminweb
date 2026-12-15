import { CloudflareBody, useCloudflare } from "./cloudflare/CloudflareView";

// Consumo de Cloudflare frente a los límites del plan gratis. Solo lee las filas diarias del agente
// cloudflare-usage: abrir la página no consulta a Cloudflare. Solo ADMIN.
export default function CloudflarePage() {
  const state = useCloudflare();
  return (
    <div style={{ maxWidth: 1100 }}>
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Cloudflare</h1>
      <p style={{ margin: "4px 0 24px", color: "#5a7566", fontSize: 14 }}>Consumo y límites del plan gratis · hoy solo Turnstile (captcha)</p>
      <CloudflareBody {...state} />
    </div>
  );
}
