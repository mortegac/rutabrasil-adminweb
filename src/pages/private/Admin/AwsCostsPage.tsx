import { useEffect, useMemo, useState } from "react";
import { client } from "../../../lib/amplify-client";
import { usdInClp } from "../../../lib/usdRate";
import { BillChart, Figure, FixedTable, Section, SplitBar, Simulator } from "./awsCosts/AwsCostsParts";
import {
  DEFAULT_RATE, deltaText, formatClp, listPriceOf, monthName, monthTitle, prevPeriod, sanitizeRate, type Snapshot,
} from "./awsCosts/awsCostsLib";

// Costos unitarios mensuales de AWS. Solo lee filas guardadas por el agente aws-costs (día 3 de cada mes):
// la página nunca consulta a AWS, así que abrirla no cuesta nada. Montos internos, solo ADMIN.

const QUERY = `query AwsCostSnapshots {
  awsCostSnapshots { period computedAt billTotal usuarioCost itinerarioCost fixedCost unattributedCost perUsuario perItinerario usuariosActivos itinerarios forecastCurrentMonth detail }
}`;
const RATE_KEY = "awsCosts.rate";

function storedRate(): string | null {
  try { return localStorage.getItem(RATE_KEY); } catch { return null; }
}

export default function AwsCostsPage() {
  const [rows, setRows] = useState<Snapshot[] | null>(null);
  const [error, setError] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [rateText, setRateText] = useState(() => storedRate() ?? String(DEFAULT_RATE));
  const [picked, setPicked] = useState<string | null>(null);

  async function load() {
    setReloading(true);
    setError(false);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await (client as any).graphql({ query: QUERY });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setRows(((res as any).data?.awsCostSnapshots ?? []) as Snapshot[]);
    } catch {
      setError(true);
    } finally {
      setReloading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  // Sin un valor escrito antes en este navegador, el dólar parte del valor actual de las tasas de cambio.
  useEffect(() => {
    if (storedRate() !== null) return;
    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const res = await (client as any).graphql({ query: "query R { listExchangeRates(limit: 500) { items { moneda valorPorBRL fechaActualizacion } } }" });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const usd = usdInClp((res as any).data?.listExchangeRates?.items ?? []);
        if (usd) setRateText(String(Math.round(usd.clp)));
      } catch { /* queda el valor por defecto */ }
    })();
  }, []);

  const rate = sanitizeRate(parseFloat(rateText));
  function onRate(text: string) {
    setRateText(text);
    try { localStorage.setItem(RATE_KEY, text); } catch { /* almacenamiento bloqueado: vale solo en esta visita */ }
  }

  const row = useMemo(() => rows?.find((r) => r.period === picked) ?? rows?.[0] ?? null, [rows, picked]);
  const previous = row && rows ? rows.find((r) => r.period === prevPeriod(row.period)) : undefined;
  const prevKey = row ? prevPeriod(row.period) : null;
  const lp = row ? listPriceOf(row) : null;

  const subtitle = row
    ? `${monthTitle(row.period)}${row.computedAt ? ` · calculado el ${row.computedAt.slice(0, 10).split("-").reverse().join("-")}` : ""} · montos en dólares convertidos a CLP, sin IVA`
    : "Montos en dólares convertidos a CLP, sin IVA";

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: "#064E3B" }}>Costos AWS</h1>
          <p style={{ margin: "4px 0 0", color: "#5a7566", fontSize: 14 }}>{subtitle}</p>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
          {rows && rows.length > 0 && (
            <label style={{ fontSize: 12, color: "#5a7566" }}>Mes<br />
              <select value={row?.period ?? ""} onChange={(e) => setPicked(e.target.value)}
                style={{ padding: "8px 10px", border: "1px solid #ddd5c3", borderRadius: 8, fontSize: 14 }}>
                {rows.map((r) => <option key={r.period} value={r.period}>{monthTitle(r.period)}</option>)}
              </select>
            </label>
          )}
          <label style={{ fontSize: 12, color: "#5a7566" }}>Dólar (CLP)<br />
            <input type="number" min={1} step={1} value={rateText} onChange={(e) => onRate(e.target.value)}
              aria-invalid={!(parseFloat(rateText) > 0)} style={{ width: 110, padding: "8px 10px", border: "1px solid #ddd5c3", borderRadius: 8, fontSize: 14 }} />
            {!(parseFloat(rateText) > 0) && <span role="status" style={{ display: "block", color: "#a32121" }}>Valor inválido: se usa {DEFAULT_RATE.toLocaleString("es-CL")}</span>}
          </label>
        </div>
      </div>

      {reloading && rows && <p role="status" style={{ fontSize: 12, color: "#72847c" }}>Actualizando…</p>}
      {rows === null && !error && <p role="status" style={{ color: "#5a7566" }}>Cargando costos…</p>}
      {error && (
        <p role="alert" style={{ color: "#a32121" }}>
          No pudimos cargar los costos de AWS. <button type="button" onClick={() => void load()} style={{ cursor: "pointer" }}>Reintentar</button>
        </p>
      )}
      {rows && rows.length === 0 && (
        <p style={{ color: "#5a7566" }}>Todavía no hay meses calculados. El primer cálculo se guarda el día 3 de cada mes, con el mes anterior ya cerrado.</p>
      )}

      {rows && row && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" style={{ marginBottom: 20 }}>
            <Figure k="perItinerario" name="Por itinerario" value={formatClp(row.perItinerario, rate)}
              detail={`${row.itinerarios ?? 0} itinerarios en el mes`} delta={deltaText(row.perItinerario, previous?.perItinerario, prevKey)} />
            <Figure k="perUsuario" name="Por usuario activo" value={formatClp(row.perUsuario, rate)}
              detail={`al mes · ${row.usuariosActivos ?? 0} activos`} delta={deltaText(row.perUsuario, previous?.perUsuario, prevKey)} />
            <Figure k="fixed" name="Plataforma fija" value={formatClp(row.fixedCost, rate)}
              detail="al mes" delta={deltaText(row.fixedCost, previous?.fixedCost, prevKey)} />
          </div>

          <Section title="Cobro AWS y negocio" aside={monthTitle(row.period)}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Figure k="bill" name="Cobro AWS" value={formatClp(row.billTotal, rate)}
                detail={`${monthName(row.period)}${row.forecastCurrentMonth != null ? ` · proyección ${formatClp(row.forecastCurrentMonth, rate)}` : ""}`} />
              <Figure k="network" name="Red en el mes" value={`${row.usuariosActivos ?? 0} · ${row.itinerarios ?? 0}`}
                detail="usuarios activos · itinerarios" />
              <Figure k="listVsBill" name="Lista vs cobrado por AWS" value={lp ? formatClp(lp.billTotal, rate) : "—"}
                detail={lp ? `a precio lista · Lambda ${formatClp(lp.lambdaList, rate)} vs ${formatClp(lp.lambdaBilled, rate)} cobrado` : "sin datos de precio lista para este mes"} />
            </div>
          </Section>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3" style={{ marginBottom: 20 }}>
            <div className="xl:col-span-2"><Section title="Cobro mensual de AWS"><BillChart rows={rows} selected={row.period} rate={rate} onSelect={setPicked} /></Section></div>
            <Section title="Variable, fijo y pruebas"><SplitBar row={row} /></Section>
          </div>

          <Section title="Simulador de crecimiento"><Simulator row={row} newest={rows[0]!} rate={rate} /></Section>
          <Section title="Plataforma fija, detalle"><FixedTable row={row} rate={rate} /></Section>

          <p style={{ fontSize: 12, color: "#72847c", maxWidth: 760 }}>
            Cada línea del cobro de AWS se asigna a usuarios, itinerarios o plataforma fija según su uso medido; la suma cuadra con el cobro.
            Un itinerario cuenta solo los recursos que usa: guardado, correo de aviso y su registro. Se recalcula el día 3 de cada mes.
          </p>
        </>
      )}
    </div>
  );
}
