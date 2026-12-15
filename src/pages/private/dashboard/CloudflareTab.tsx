import { Link } from "react-router-dom";
import { PATHS } from "../../../router/paths";
import { CloudflareBody, useCloudflare } from "../Admin/cloudflare/CloudflareView";

/** Mismo consumo que la página Cloudflare, dentro de /panel. */
export default function CloudflareTab() {
  const state = useCloudflare();
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <p style={{ margin: 0, color: "#5a7566", fontSize: 13 }}>
        Consumo del plan gratis de Cloudflare. <Link to={PATHS.ADMIN_CLOUDFLARE} style={{ color: "#00776e" }}>Ver página completa →</Link>
      </p>
      <CloudflareBody {...state} />
    </div>
  );
}
