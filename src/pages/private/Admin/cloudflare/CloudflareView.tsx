import { useEffect, useState } from "react";
import { client } from "../../../../lib/amplify-client";
import { COLORS, QUERY, dailySeries, dayLabel, levelOf, parseDetail, percent, type Detail, type Metric, type Snapshot } from "./cloudflareLib";

const card: React.CSSProperties = { background: "white", border: "1px solid #e1e8e3", borderRadius: 13, padding: 20, minWidth: 0 };
const muted: React.CSSProperties = { color: "#5a7566", fontSize: 13 };
const fmt = (n: number) => Math.round(n).toLocaleString("es-CL");

/** Carga las filas guardadas por el agente (nunca consulta a Cloudflare). */
export function useCloudflare() {
  const [rows, setRows] = useState<Snapshot[] | null>(null);
  const [error, setError] = useState(false);
  const [reloading, setReloading] = useState(false);
  async function load() {
    setReloading(true);
    setError(false);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await (client as any).graphql({ query: QUERY });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setRows(((res as any).data?.cloudflareSnapshots ?? []) as Snapshot[]);
    } catch {
      setError(true);
    } finally {
      setReloading(false);
    }
  }
  useEffect(() => { void load(); }, []);
  return { rows, error, reloading, reload: () => void load() };
}

function MetricRow({ m }: { m: Metric }) {
  const level = levelOf(m.used, m.limit);
  const pct = percent(m.used, m.limit);
  return (
    <div style={{ padding: "12px 0", borderTop: "1px solid #eef2ef" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <span style={{ fontWeight: 600, color: "#18372e", fontSize: 14 }}>{m.label}</span>
        <span style={{ fontWeight: 700, color: COLORS[level].text, fontSize: 14 }}>
          {fmt(m.used)}{m.limit ? ` de ${fmt(m.limit)} ${m.unit}` : ` ${m.unit} · sin límite`}
          {m.limit ? ` (${pct} %)` : ""}
        </span>
      </div>
      {m.limit ? (
        <div role="progressbar" aria-label={m.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
          style={{ height: 8, borderRadius: 4, background: "#e8efe9", marginTop: 8, overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: COLORS[level].bar }} />
        </div>
      ) : null}
      {level !== "ok" && <p style={{ ...muted, margin: "6px 0 0", color: COLORS[level].text }}>{level === "critical" ? "Cerca del límite del plan gratis." : "Por encima del 70 % del plan gratis."}</p>}
      {m.note && <p style={{ ...muted, margin: "6px 0 0" }}>{m.note}</p>}
    </div>
  );
}

function Daily({ byDay }: { byDay: Record<string, number> }) {
  const series = dailySeries(byDay);
  const max = Math.max(1, ...series.map((s) => s.count));
  if (!series.length) return <p style={muted}>Aún no hay desafíos registrados.</p>;
  return (
    <div role="img" aria-label={`Desafíos por día: ${series.map((s) => `${dayLabel(s.day)} ${s.count}`).join(", ")}`}
      style={{ display: "flex", gap: 6, alignItems: "flex-end", height: 120, marginTop: 8 }}>
      {series.map((s) => (
        <div key={s.day} style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
          <div style={{ fontSize: 11, color: "#5a7566" }}>{fmt(s.count)}</div>
          <div style={{ height: Math.max(2, (s.count / max) * 80), background: "#009D91", borderRadius: "4px 4px 0 0" }} />
          <div style={{ fontSize: 11, color: "#5a7566", marginTop: 2 }}>{dayLabel(s.day)}</div>
        </div>
      ))}
    </div>
  );
}

export function CloudflareBody({ rows, error, reloading, reload }: ReturnType<typeof useCloudflare>) {
  if (error) {
    return (
      <div role="alert" style={{ ...card, borderColor: "#c0392b" }}>
        <p style={{ margin: "0 0 8px", color: "#a3281c", fontWeight: 600 }}>No pudimos cargar el consumo de Cloudflare. Revisa tu conexión y vuelve a intentarlo.</p>
        <button type="button" onClick={reload} disabled={reloading} style={{ minHeight: 40, padding: "0 16px", borderRadius: 8, border: "1px solid #064E3B", background: "white", cursor: "pointer", fontWeight: 600 }}>Reintentar</button>
      </div>
    );
  }
  if (rows === null) return <p role="status" style={muted}>Cargando…</p>;
  const row = rows[0];
  const detail: Detail | null = row ? parseDetail(row.detail) : null;
  if (!row || !detail) {
    return <div style={card}><p style={{ margin: 0 }}>Todavía no hay datos. El agente «Consumo de Cloudflare» corre todos los días a las 06:30 UTC; también puedes ejecutarlo desde Administración → Agentes.</p></div>;
  }
  const total = detail.products.reduce((s, p) => s + p.costUSD, 0);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {detail.alerts.length > 0 && (
        <div role="alert" style={{ ...card, borderColor: detail.alerts.some((a) => a.level === "critical") ? "#c0392b" : "#FFC928" }}>
          <strong style={{ color: "#18372e" }}>Atención: límites del plan gratis</strong>
          <ul style={{ margin: "8px 0 0", paddingLeft: 20, color: "#18372e", fontSize: 14 }}>{detail.alerts.map((a) => <li key={a.product + a.metric}>{a.text}</li>)}</ul>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
        <div style={card}><div style={muted}>Gasto del mes</div><div style={{ fontSize: 28, fontWeight: 700, color: "#064E3B" }}>US$ {total.toFixed(2)}</div><div style={muted}>{detail.costNote ?? "Plan gratis."}</div></div>
        <div style={card}><div style={muted}>Productos</div><div style={{ fontSize: 28, fontWeight: 700, color: "#064E3B" }}>{detail.products.length}</div><div style={muted}>{detail.products.map((p) => p.name).join(", ")}</div></div>
        <div style={card}><div style={muted}>Alertas</div><div style={{ fontSize: 28, fontWeight: 700, color: detail.alerts.length ? "#a3281c" : "#064E3B" }}>{detail.alerts.length}</div><div style={muted}>Avisan desde 70 % y 90 % de un límite.</div></div>
      </div>
      {detail.products.map((p) => (
        <section key={p.id} style={card} aria-label={p.name}>
          <h2 style={{ margin: 0, fontSize: 17, color: "#18352d" }}>{p.name} <span style={{ ...muted, fontWeight: 400 }}>· plan {p.plan}</span></h2>
          {p.metrics.map((m) => <MetricRow key={m.key} m={m} />)}
        </section>
      ))}
      <section style={card} aria-label="Desafíos por día">
        <h2 style={{ margin: 0, fontSize: 17, color: "#18352d" }}>Desafíos de Turnstile por día</h2>
        <Daily byDay={detail.challengesByDay} />
        {Object.keys(detail.challengesByHost).length > 0 && (
          <table style={{ width: "100%", marginTop: 16, fontSize: 14, borderCollapse: "collapse" }}>
            <caption style={{ textAlign: "left", ...muted, paddingBottom: 6 }}>Por dominio, últimos 7 días</caption>
            <tbody>
              {Object.entries(detail.challengesByHost).sort((a, b) => b[1] - a[1]).map(([host, n]) => (
                <tr key={host} style={{ borderTop: "1px solid #eef2ef" }}><td style={{ padding: "6px 0" }}>{host}</td><td style={{ textAlign: "right", fontWeight: 600 }}>{fmt(n)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <p style={{ ...muted, margin: 0 }}>
        Datos del {row.day}{row.computedAt ? `, calculados el ${row.computedAt.slice(0, 10).split("-").reverse().join("-")}` : ""}. Límites del plan gratis revisados el {detail.limitsReviewed ?? "—"}: pueden cambiar, revísalos en la documentación de Cloudflare.
        Cloudflare solo conserva 7 días de analíticas en el plan gratis; el historial largo vive aquí.
      </p>
    </div>
  );
}
