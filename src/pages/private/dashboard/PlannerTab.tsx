import { useEffect, useMemo, useState } from "react";
import { client } from "../../../lib/amplify-client";
import { Bars, Metric, cardS, fmt, h2S } from "../DashboardGeneral";
import { summarize, type PlannerRow } from "./plannerStats";

const QUERY = `query PlannerStats($desde: String) {
  trips: tripsBySource(source: "planner-web", createdAt: { ge: $desde }, limit: 1000) {
    items { createdAt paisOrigen destino dias adultos ninos interesesJson ritmo nivelPresupuesto presupuestoTotalBRL plannerVersion }
  }
  shared: listSharedTrips(limit: 1000) { items { createdAt } }
}`;
const grid = { display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginBottom: 16 } as const;
const brl = (n: number) => `R$ ${Math.round(n).toLocaleString("es-CL")}`;
const dec = (n: number) => n.toFixed(1).replace(".", ",");
const select = { border: "1px solid #dce5df", background: "white", borderRadius: 8, padding: 10, color: "#18352d" } as const;

/** Viajes creados en Ruta-Planner: solo cifras agregadas, sin datos personales. */
export default function PlannerTab() {
  const [rows, setRows] = useState<PlannerRow[] | null>(null);
  const [shared, setShared] = useState<{ createdAt: string }[]>([]);
  const [error, setError] = useState(false);
  const [period, setPeriod] = useState(30);

  useEffect(() => {
    (async () => {
      try {
        const desde = new Date(Date.now() - 180 * 86400000).toISOString(); // 6 meses para el gráfico mensual
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const res = await (client as any).graphql({ query: QUERY, variables: { desde } });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const d = (res as any).data;
        setRows(d?.trips?.items ?? []);
        setShared(d?.shared?.items ?? []);
      } catch {
        setError(true);
      }
    })();
  }, []);

  const view = useMemo(() => {
    if (!rows) return null;
    const from = Date.now() - period * 86400000;
    const inPeriod = rows.filter((r) => new Date(r.createdAt).getTime() >= from);
    const sharedN = shared.filter((s) => new Date(s.createdAt).getTime() >= from).length;
    return { period: summarize(inPeriod, sharedN), months: summarize(rows, 0).porMes };
  }, [rows, shared, period]);

  if (error) return <p role="alert" style={{ color: "#a32121" }}>No pudimos cargar los viajes de Ruta-Planner. Revisa tu conexión y recarga la página.</p>;
  if (!view) return <p role="status" style={{ color: "#5a7566" }}>Cargando viajes…</p>;
  const s = view.period;
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <p style={{ margin: 0, color: "#667b72" }}>Viajes creados con el planificador de la web. Solo cifras agregadas.</p>
        <select value={period} onChange={(e) => setPeriod(Number(e.target.value))} aria-label="Período" style={select}>
          <option value={7}>Últimos 7 días</option>
          <option value={30}>Últimos 30 días</option>
          <option value={90}>Últimos 90 días</option>
          <option value={180}>Últimos 6 meses</option>
        </select>
      </div>
      <div style={grid}>
        <Metric label="Viajes creados" value={fmt(s.total)} desc="En el período seleccionado" />
        <Metric label="Viajes compartidos" value={fmt(s.shared)} desc="Guardados con enlace para compartir" />
        <Metric label="Duración promedio" value={s.total ? `${dec(s.avgDays)} días` : "—"} desc="Días por viaje" />
        <Metric label="Viajeros por viaje" value={s.total ? dec(s.avgPeople) : "—"} desc="Adultos y niños" />
        <Metric label="Presupuesto promedio" value={s.total ? brl(s.avgBudgetBRL) : "—"} desc="Total estimado por viaje" />
      </div>
      <div style={{ ...grid, gridTemplateColumns: "1fr 1fr" }}>
        <div style={cardS}><h2 style={h2S}>Viajes por mes (últimos 6 meses)</h2><Bars items={view.months} /></div>
        <div style={cardS}><h2 style={h2S}>Destinos más elegidos</h2><Bars items={s.porDestino} /></div>
        <div style={cardS}><h2 style={h2S}>País de origen</h2><Bars items={s.porPais} /></div>
        <div style={cardS}><h2 style={h2S}>Intereses elegidos</h2><Bars items={s.porIntereses} /></div>
        <div style={cardS}><h2 style={h2S}>Ritmo del viaje</h2><Bars items={s.porRitmo} /></div>
        <div style={cardS}><h2 style={h2S}>Nivel de presupuesto</h2><Bars items={s.porNivel} /></div>
        <div style={cardS}><h2 style={h2S}>Versión del planificador</h2><Bars items={s.porVersion} /></div>
      </div>
    </>
  );
}
