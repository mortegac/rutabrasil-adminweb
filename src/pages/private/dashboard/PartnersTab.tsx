import { useEffect, useState } from "react";
import { loadPartnersData, type PartnersData } from "../Partners/partnersShared";
import { ESTADO_LABEL } from "../Partners/partnersShared";
import { Bars, Metric, cardS, fmt, h2S } from "../DashboardGeneral";
import { porPais, porPerfil, porPlan, porTipo, summarize } from "./partnersStats";

const label = (e: string) => (ESTADO_LABEL as Record<string, string>)[e] ?? e;
const grid = { display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginBottom: 16 } as const;

/** Solicitudes de RutaPartners (afiliados) y RutaBusiness (negocios), solo cifras agregadas. */
export default function PartnersTab() {
  const [data, setData] = useState<PartnersData | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { loadPartnersData().then(setData).catch(() => setError(true)); }, []);

  if (error) return <p role="alert" style={{ color: "#a32121" }}>No pudimos cargar las solicitudes de partners.</p>;
  if (!data) return <p role="status" style={{ color: "#5a7566" }}>Cargando solicitudes…</p>;

  const p = summarize(data.partners, label);
  const b = summarize(data.businesses, label);
  const months = p.porMes.map((m, i) => [m.label, m.count + (b.porMes[i]?.count ?? 0)] as [string, number]);
  return (
    <>
      <div style={grid}>
        <Metric label="Solicitudes RutaPartners" value={fmt(p.total)} desc={`${p.pendientes} pendientes · ${p.validados} validados`} />
        <Metric label="Solicitudes RutaBusiness" value={fmt(b.total)} desc={`${b.pendientes} pendientes · ${b.validados} validados`} />
        <Metric label="Comisiones registradas" value={fmt(data.commissions.length)} desc="El programa de comisiones aún no está activo" />
      </div>
      <div style={{ ...grid, gridTemplateColumns: "1fr 1fr" }}>
        <div style={cardS}><h2 style={h2S}>Partners por perfil</h2><Bars items={porPerfil(data.partners)} /></div>
        <div style={cardS}><h2 style={h2S}>Partners por país</h2><Bars items={porPais(data.partners)} /></div>
        <div style={cardS}><h2 style={h2S}>Negocios por rubro</h2><Bars items={porTipo(data.businesses)} /></div>
        <div style={cardS}><h2 style={h2S}>Negocios por plan de interés</h2><Bars items={porPlan(data.businesses)} /></div>
        <div style={cardS}><h2 style={h2S}>Estado de las solicitudes de partners</h2><Bars items={p.estados} /></div>
        <div style={cardS}><h2 style={h2S}>Solicitudes por mes (partners + negocios)</h2><Bars items={months} /></div>
      </div>
    </>
  );
}
