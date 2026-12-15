import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { client } from "../../../lib/amplify-client";
import { PATHS } from "../../../router/paths";
import { usdInClp } from "../../../lib/usdRate";
import { BillChart, SplitBar } from "../Admin/awsCosts/AwsCostsParts";
import { DEFAULT_RATE, deltaText, formatClp, monthTitle, prevPeriod, sanitizeRate, type Snapshot } from "../Admin/awsCosts/awsCostsLib";
import { Metric, cardS, h2S } from "../DashboardGeneral";

const QUERY = `query AwsCostSnapshots { awsCostSnapshots { period computedAt billTotal usuarioCost itinerarioCost fixedCost unattributedCost perUsuario perItinerario usuariosActivos itinerarios forecastCurrentMonth detail } }`;
const RATES = "query R { listExchangeRates(limit: 500) { items { moneda valorPorBRL fechaActualizacion } } }";

/** Resumen de costos de AWS: lee las filas mensuales guardadas (nunca consulta a AWS). El detalle está en Costos AWS. */
export default function AwsTab() {
  const [rows, setRows] = useState<Snapshot[] | null>(null);
  const [rate, setRate] = useState(() => {
    try { return sanitizeRate(parseFloat(localStorage.getItem("awsCosts.rate") ?? "")); } catch { return DEFAULT_RATE; }
  });
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const c = client as any;
        const res = await c.graphql({ query: QUERY });
        setRows(res.data?.awsCostSnapshots ?? []);
        if (localStorage.getItem("awsCosts.rate") === null) {
          const r = await c.graphql({ query: RATES });
          const usd = usdInClp(r.data?.listExchangeRates?.items ?? []);
          if (usd) setRate(Math.round(usd.clp));
        }
      } catch {
        setError(true);
      }
    })();
  }, []);

  if (error) return <p role="alert" style={{ color: "#a32121" }}>No pudimos cargar los costos de AWS.</p>;
  if (!rows) return <p role="status" style={{ color: "#5a7566" }}>Cargando costos…</p>;
  if (!rows.length) {
    return <p style={{ color: "#5a7566" }}>Todavía no hay meses calculados. El primer cálculo se guarda el día 3 de cada mes, con el mes anterior ya cerrado.</p>;
  }

  const row = rows.find((r) => r.period === picked) ?? rows[0]!;
  const prev = rows.find((r) => r.period === prevPeriod(row.period));
  const grid = { display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginBottom: 16 } as const;
  return (
    <>
      <div style={grid}>
        <Metric label={`Cobro AWS · ${monthTitle(row.period)}`} value={formatClp(row.billTotal, rate)} desc={deltaText(row.billTotal, prev?.billTotal, prevPeriod(row.period))} />
        <Metric label="Por itinerario" value={formatClp(row.perItinerario, rate)} desc={`${row.itinerarios ?? 0} itinerarios`} />
        <Metric label="Por usuario activo" value={formatClp(row.perUsuario, rate)} desc={`${row.usuariosActivos ?? 0} activos`} />
        <Metric label="Plataforma fija" value={formatClp(row.fixedCost, rate)} desc="al mes" />
      </div>
      <div style={{ ...grid, gridTemplateColumns: "2fr 1fr" }}>
        <div style={cardS}><h2 style={h2S}>Cobro mensual de AWS</h2><BillChart rows={rows} selected={row.period} rate={rate} onSelect={setPicked} /></div>
        <div style={cardS}><h2 style={h2S}>Variable, fijo y sin atribuir</h2><SplitBar row={row} /></div>
      </div>
      <p style={{ fontSize: 12, color: "#5a7566" }}>
        Montos en dólares convertidos a CLP (1 USD = {rate.toLocaleString("es-CL")} CLP), sin IVA. <Link to={PATHS.ADMIN_COSTOS_AWS} style={{ color: "#00776e" }}>Ver detalle en Costos AWS →</Link>
      </p>
    </>
  );
}
