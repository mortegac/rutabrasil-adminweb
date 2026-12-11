import { Fragment, type ReactNode } from "react";
import { formatDayLong, groupByDay } from "../../lib/dateRange";

interface Props<T> {
  title: string;
  subtitle: string;
  columns: readonly string[];
  rows: readonly T[];
  getKey: (row: T) => string;
  /** Fecha ISO usada para ordenar y agrupar por día local. */
  getDate: (row: T) => string;
  /** Sustantivo del contador del grupo. */
  noun: { singular: string; plural: string };
  /** Debe devolver las celdas <td> de la fila. */
  renderCells: (row: T) => ReactNode;
  loading: boolean;
  emptyMessage: string;
}

const thS: React.CSSProperties = {
  padding: "10px 16px", textAlign: "left", fontSize: 11, fontWeight: 700,
  color: "#72847c", textTransform: "uppercase", letterSpacing: "0.06em", whiteSpace: "nowrap",
};

/** Tarjeta con tabla agrupada por día (más reciente primero) y filas de cabecera de grupo. */
export default function DayGroupedTable<T>({ title, subtitle, columns, rows, getKey, getDate, noun, renderCells, loading, emptyMessage }: Props<T>) {
  const groups = groupByDay(rows, getDate);
  return (
    <div style={{ background: "white", border: "1px solid #e8e4da", borderRadius: 16, overflow: "hidden" }}>
      <div style={{ padding: "20px 20px 14px" }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "#064E3B" }}>{title}</h2>
        <p style={{ margin: "2px 0 0", fontSize: 13, color: "#72847c" }}>{subtitle}</p>
      </div>
      {loading ? (
        <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>Cargando...</div>
      ) : groups.length === 0 ? (
        <div style={{ textAlign: "center", padding: 48, color: "#5a7566" }}>{emptyMessage}</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderTop: "1px solid #edf1ee", borderBottom: "1px solid #edf1ee" }}>
                {columns.map((h) => <th key={h} style={thS}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <Fragment key={g.key}>
                  <tr style={{ background: "#f3f4f6" }}>
                    <td colSpan={columns.length} style={{ padding: "8px 16px", fontSize: 13, fontWeight: 600, color: "#374151" }}>
                      {formatDayLong(g.key)} · {g.rows.length} {g.rows.length === 1 ? noun.singular : noun.plural}
                    </td>
                  </tr>
                  {g.rows.map((row) => (
                    <tr key={getKey(row)} style={{ borderTop: "1px solid #edf1ee" }}>{renderCells(row)}</tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
