import { lazy, Suspense, useState, type KeyboardEvent } from "react";
import { usePermissions } from "../../hooks/usePermissions";
import DashboardGeneral from "./DashboardGeneral";

const PlannerTab = lazy(() => import("./dashboard/PlannerTab"));
const PartnersTab = lazy(() => import("./dashboard/PartnersTab"));
const AwsTab = lazy(() => import("./dashboard/AwsTab"));
const CloudflareTab = lazy(() => import("./dashboard/CloudflareTab"));
const AgentsTab = lazy(() => import("./dashboard/AgentsTab"));

// /panel con pestañas: información actual (visión general), estadística de RutaPartners y costos de AWS.
export default function Dashboard() {
  const { hasPermission } = usePermissions();
  const tabs = [
    { id: "actual", label: "Información actual" },
    { id: "planner", label: "Ruta-Planner" },
    ...(hasPermission("admin.partners") ? [{ id: "partners", label: "Ruta-Partners" }] : []),
    { id: "inventario", label: "Inventario Catálogo" },
    ...(hasPermission("admin.costos-aws") ? [{ id: "aws", label: "Costos AWS" }] : []),
    ...(hasPermission("admin.cloudflare") ? [{ id: "cloudflare", label: "Cloudflare" }] : []),
    ...(hasPermission("admin.agentes") ? [{ id: "agentes", label: "Agentes" }] : []),
  ];
  const [active, setActive] = useState("actual");
  const current = tabs.some((t) => t.id === active) ? active : "actual";

  function onKey(e: KeyboardEvent<HTMLButtonElement>) {
    const i = tabs.findIndex((t) => t.id === current);
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const t = tabs[(next + tabs.length) % tabs.length]!;
    setActive(t.id);
    document.getElementById(`dash-tab-${t.id}`)?.focus();
  }

  return (
    <div style={{ maxWidth: 1600 }}>
      {tabs.length > 1 && (
        <div role="tablist" aria-label="Secciones del panel" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16, borderBottom: "1px solid #e1e8e3" }}>
          {tabs.map((t) => (
            <button key={t.id} id={`dash-tab-${t.id}`} role="tab" type="button" aria-selected={current === t.id} aria-controls={`dash-panel-${t.id}`}
              tabIndex={current === t.id ? 0 : -1} onClick={() => setActive(t.id)} onKeyDown={onKey}
              style={{ padding: "10px 18px", border: 0, borderBottom: `3px solid ${current === t.id ? "#009D91" : "transparent"}`, background: "none", cursor: "pointer", fontWeight: 700, color: current === t.id ? "#064E3B" : "#5a7566", fontSize: 14 }}>
              {t.label}
            </button>
          ))}
        </div>
      )}
      <div role="tabpanel" id={`dash-panel-${current}`} aria-labelledby={`dash-tab-${current}`}>
        {current === "actual" && <DashboardGeneral />}
        {current === "inventario" && <DashboardGeneral mode="inventario" />}
        <Suspense fallback={<p role="status" style={{ color: "#5a7566" }}>Cargando…</p>}>
          {current === "planner" && <PlannerTab />}
          {current === "partners" && <PartnersTab />}
          {current === "aws" && <AwsTab />}
          {current === "cloudflare" && <CloudflareTab />}
          {current === "agentes" && <AgentsTab />}
        </Suspense>
      </div>
    </div>
  );
}
