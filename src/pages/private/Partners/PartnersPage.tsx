import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import SlideOver from "../../../components/ui/SlideOver";
import { usePermissions } from "../../../hooks/usePermissions";
import { PATHS } from "../../../router/paths";
import BusinessPanel from "./BusinessPanel";
import BusinessTab from "./BusinessTab";
import CoverageTab from "./CoverageTab";
import DashboardTab from "./DashboardTab";
import PartnersTab from "./PartnersTab";
import { actionButton, loadPartnersData, type PartnersData } from "./partnersShared";

const TABS = [["", "Dashboard"], ["lista", "Partners"], ["negocios", "Negocios"], ["catalogo", "Catálogo vinculado"]] as const;
const message: React.CSSProperties = { textAlign: "center", padding: 48, color: "#5a7566" };

export default function PartnersPage() {
  // La API solo permite ADMIN sobre partners y negocios.
  const { isAdmin } = usePermissions();
  const { tab = "" } = useParams();
  const [data, setData] = useState<PartnersData | null>(null);
  const [failed, setFailed] = useState(false);
  const [businessId, setBusinessId] = useState("");
  const business = data?.businesses.find((b) => b.id === businessId);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await loadPartnersData());
    } catch {
      setFailed(true);
      toast.error("Error cargando los datos de partners");
    }
  }, []);

  useEffect(() => { if (isAdmin) void load(); }, [isAdmin, load]);

  if (!isAdmin) return <div style={message}>Solo las personas administradoras pueden ver esta sección.</div>;

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Partners</h1>
        <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>Afiliados, negocios y su relación con el catálogo</p>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
        {TABS.map(([k, label]) => (
          <Link key={k} to={k ? `${PATHS.PARTNERS}/${k}` : PATHS.PARTNERS}
            style={{ padding: "9px 18px", borderRadius: 24, textDecoration: "none", fontWeight: 700, fontSize: 13, background: tab === k ? "#064E3B" : "#e8e4da", color: tab === k ? "white" : "#18372e" }}>
            {label}
          </Link>
        ))}
      </div>

      {failed && (
        <div style={message}>
          No se pudieron cargar los datos. <button style={actionButton} onClick={() => void load()}>Reintentar</button>
        </div>
      )}
      {!data && !failed && <div style={message}>Cargando...</div>}
      {data && (
        <>
          {tab === "lista" ? <PartnersTab data={data} reload={load} />
            : tab === "negocios" ? <BusinessTab data={data} onOpen={setBusinessId} />
              : tab === "catalogo" ? <CoverageTab data={data} reload={load} onOpen={setBusinessId} />
                : <DashboardTab data={data} />}
          <SlideOver open={!!business} onClose={() => setBusinessId("")} title={business?.nombre ?? ""} width={540}>
            {business && <BusinessPanel key={business.id} business={business} data={data} reload={load} onClose={() => setBusinessId("")} />}
          </SlideOver>
        </>
      )}
    </div>
  );
}
