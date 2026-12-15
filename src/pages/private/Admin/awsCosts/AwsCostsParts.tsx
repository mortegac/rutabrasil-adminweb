import { useState, type ReactNode } from "react";
import tips from "./awsCostsTips.json";
import {
  fixedLinesOf, formatClp, formatNumber, listPriceOf, listPriceRow, monthShort, parseCount, simulateUsd, type Snapshot,
} from "./awsCostsLib";

const card = { background: "white", border: "1px solid #e8e4da", borderRadius: 16, padding: 20, minWidth: 0 } as const;
const label = { fontSize: 11, fontWeight: 700, color: "#5a7566", textTransform: "uppercase", letterSpacing: "0.06em" } as const;
const sub = { fontSize: 12, color: "#5a7566", overflowWrap: "anywhere" } as const;

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section style={{ ...card, marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#064E3B" }}>{title}</h2>
        {aside && <span style={sub}>{aside}</span>}
      </div>
      {children}
    </section>
  );
}

/** ⓘ con una frase que explica la cifra; sin texto para la clave, no se dibuja. */
export function Info({ k, name }: { k: string; name: string }) {
  const text = (tips as Record<string, string>)[k];
  if (!text) return null;
  return (
    <span title={text} role="note" aria-label={`Qué significa: ${name}. ${text}`} tabIndex={0}
      style={{ marginLeft: 6, cursor: "help", color: "#00776e", fontWeight: 700 }}>ⓘ</span>
  );
}

export function Figure({ k, name, value, detail, delta }: { k: string; name: string; value: string; detail: string; delta?: string }) {
  return (
    <div style={card}>
      <div style={label}>{name}<Info k={k} name={name} /></div>
      <div style={{ fontSize: 28, fontWeight: 800, color: "#064E3B", lineHeight: 1.15, margin: "6px 0 4px" }}>{value}</div>
      <div style={sub}>{detail}</div>
      {delta && <div style={{ ...sub, marginTop: 4, fontWeight: 600 }}>{delta}</div>}
    </div>
  );
}

/** Columnas del cobro mensual (viejo → nuevo); clic o Enter selecciona el mes. */
export function BillChart({ rows, selected, rate, onSelect }: { rows: Snapshot[]; selected: string; rate: number; onSelect: (p: string) => void }) {
  const data = [...rows].filter((r) => r.billTotal != null).reverse();
  const max = Math.max(1, ...data.map((r) => (r.billTotal ?? 0) * rate));
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 260 }}>
      {data.map((r) => {
        const v = (r.billTotal ?? 0) * rate;
        const on = r.period === selected;
        return (
          <button key={r.period} type="button" onClick={() => onSelect(r.period)} aria-pressed={on}
            aria-label={`${monthShort(r.period)}: ${formatClp(r.billTotal, rate)}`}
            style={{ flex: "1 1 0", maxWidth: 56, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", gap: 4, border: 0, background: "none", cursor: "pointer", padding: 0 }}>
            <span style={{ fontSize: 10, color: "#5a7566" }}>{formatClp(r.billTotal, rate)}</span>
            <span style={{ width: "100%", height: `${Math.max(2, (v / max) * 190)}px`, background: on ? "#009D91" : "#064E3B", borderRadius: "6px 6px 0 0" }} />
            <span style={{ fontSize: 11, color: "#5a7566" }}>{monthShort(r.period)}</span>
          </button>
        );
      })}
    </div>
  );
}

const SHARES = [
  { key: "variable", name: "Variable (usuarios e itinerarios)", color: "#064E3B" },
  { key: "fixed", name: "Fijo de la plataforma", color: "#009D91" },
  { key: "unattributed", name: "Sin atribuir", color: "#c9d1cc" },
] as const;

export function SplitBar({ row }: { row: Snapshot }) {
  const bill = row.billTotal;
  if (bill == null || !(bill > 0)) return <p style={sub}>Sin cobro de AWS para repartir.</p>;
  const values = { variable: (row.usuarioCost ?? 0) + (row.itinerarioCost ?? 0), fixed: row.fixedCost ?? 0, unattributed: row.unattributedCost ?? 0 };
  const pct = (k: keyof typeof values) => (values[k] / bill) * 100;
  return (
    <>
      <div role="img" aria-label="Reparto del cobro de AWS" style={{ display: "flex", height: 18, borderRadius: 9, overflow: "hidden", background: "#eee" }}>
        {SHARES.map((s) => <span key={s.key} style={{ width: `${Math.max(0, pct(s.key))}%`, background: s.color }} />)}
      </div>
      <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 6, fontSize: 13 }}>
        {SHARES.map((s) => (
          <li key={s.key} style={{ display: "flex", gap: 8, alignItems: "center", color: s.key === "unattributed" ? "#5a7566" : "#18372e" }}>
            <span aria-hidden style={{ width: 10, height: 10, borderRadius: 5, background: s.color }} />
            <span style={{ flex: 1 }}>{s.name}</span><b>{formatNumber(pct(s.key), 1)}%</b>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Simulator({ row, newest, rate }: { row: Snapshot; newest: Snapshot; rate: number }) {
  const [typed, setTyped] = useState<string | null>(null);
  const users = parseCount(typed ?? String(newest.usuariosActivos ?? ""));
  const usd = simulateUsd(row, users);
  const lp = listPriceOf(row);
  const input = { width: 140, padding: "8px 10px", border: "1px solid #ddd5c3", borderRadius: 8, fontSize: 14 } as const;
  return (
    <>
      <label style={{ ...label, display: "block", marginBottom: 6 }} htmlFor="sim-users">Usuarios activos al mes</label>
      <input id="sim-users" type="number" min={0} step={1} style={input} value={typed ?? String(newest.usuariosActivos ?? "")}
        onChange={(e) => setTyped(e.target.value)} />
      <div style={{ ...label, marginTop: 16 }}>Costo mensual estimado</div>
      <div style={{ fontSize: 28, fontWeight: 800, color: "#064E3B" }}>{formatClp(usd, rate)}</div>
      {lp && <div style={sub}>{formatClp(simulateUsd(listPriceRow(row, lp), users), rate)} con Lambda a precio lista</div>}
      <p style={{ ...sub, marginTop: 10 }}>
        Fijo + usuarios × (costo por usuario + itinerarios esperados por usuario al ritmo del mes × costo por itinerario).
      </p>
    </>
  );
}

export function FixedTable({ row, rate }: { row: Snapshot; rate: number }) {
  const lines = fixedLinesOf(row);
  if (!lines.length) return <p style={sub}>Este mes no trae detalle por servicio.</p>;
  const th = { textAlign: "left", padding: "8px 6px", fontSize: 11, color: "#5a7566", textTransform: "uppercase" } as const;
  return (
    <div tabIndex={0} role="region" aria-label="Plataforma fija, detalle" style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
        <thead><tr><th style={th}>Concepto</th><th style={{ ...th, textAlign: "right" }}>Al mes</th></tr></thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.label} style={{ borderTop: "1px solid #F2E5C8" }}>
              <td style={{ padding: "8px 6px" }}>{l.label}</td>
              <td style={{ padding: "8px 6px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{formatClp(l.usd, rate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

