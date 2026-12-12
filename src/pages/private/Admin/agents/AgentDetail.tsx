import { useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../../../lib/amplify-client";
import Button from "../../../../components/ui/Button";
import { RUN_AGENT, parseCounts, parseStringArray, stateLabel, type Agent } from "./agentsShared";

const labelS: React.CSSProperties = { margin: "14px 0 4px", fontSize: 11, fontWeight: 700, color: "#72847c", textTransform: "uppercase", letterSpacing: "0.06em" };
const textS: React.CSSProperties = { margin: 0, fontSize: 14, color: "#18372e", whiteSpace: "pre-wrap" };

interface Props {
  agent: Agent;
  onExecuted: () => Promise<void>;
}

export default function AgentDetail({ agent, onExecuted }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [running, setRunning] = useState(false);
  const tablas = parseStringArray(agent.tablasJson);
  const antes = parseCounts(agent.registrosAntesJson);
  const despues = parseCounts(agent.registrosDespuesJson);

  async function run() {
    setRunning(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = (await (client as any).graphql({ query: RUN_AGENT, variables: { agentId: agent.id } })) as
        { data?: { runAgent?: { estado?: string; resumen?: string } | null } };
      const out = res.data?.runAgent;
      const msg = `${stateLabel(out?.estado)}${out?.resumen ? `: ${out.resumen}` : ""}`;
      if (out?.estado === "COMPLETADO") toast.success(msg);
      else toast.warning(msg);
      await onExecuted();
    } catch {
      toast.error(`No se pudo ejecutar el agente ${agent.nombre}. Inténtalo de nuevo.`);
    } finally {
      setRunning(false);
      setConfirming(false);
    }
  }

  return (
    <div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {!confirming ? (
          <Button onClick={() => setConfirming(true)} disabled={running}>Ejecutar ahora</Button>
        ) : (
          <>
            <Button onClick={() => void run()} loading={running} disabled={running}>
              {running ? "Ejecutando..." : "Confirmar ejecución"}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={running}>Cancelar</Button>
          </>
        )}
      </div>
      <p style={{ margin: "8px 0 0", fontSize: 12, color: "#72847c" }}>Código: <code style={{ fontFamily: "ui-monospace, monospace" }}>{agent.codigo}</code> · {agent.activo ? "Encendido" : "Apagado"}</p>

      <p style={labelS}>Descripción</p><p style={textS}>{agent.descripcion || "—"}</p>
      <p style={labelS}>Condición</p><p style={textS}>{agent.condicion || "—"}</p>
      <p style={labelS}>Frecuencia</p>
      <p style={textS}>{agent.frecuencia || "—"} {agent.cron && <code style={{ fontFamily: "ui-monospace, monospace", color: "#5a7566" }}>({agent.cron})</code>}</p>

      <p style={labelS}>Tablas afectadas</p>
      {tablas.length === 0 ? <p style={textS}>—</p> : (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ color: "#72847c", textAlign: "left" }}><th style={{ padding: "4px 0" }}>Tabla</th><th>Antes</th><th>Después</th></tr></thead>
          <tbody>
            {tablas.map((t) => (
              <tr key={t} style={{ borderTop: "1px solid #edf1ee" }}>
                <td style={{ padding: "6px 0", fontFamily: "ui-monospace, monospace" }}>{t}</td>
                <td>{antes[t] ?? "—"}</td><td>{despues[t] ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p style={labelS}>Plan de contingencia</p><p style={textS}>{agent.planContingencia || "—"}</p>
      {agent.usaIA && (
        <>
          <p style={labelS}>Inteligencia artificial</p>
          <p style={textS}>Modelo: {agent.modeloIA || "—"} · Máx. tokens: {agent.maxTokens ?? "—"}</p>
        </>
      )}
    </div>
  );
}
