import { useState } from "react";
import { toast } from "react-toastify";
import type { EstadoAlta } from "../../../types/schema";
import { inputStyle, labelStyle } from "../Catalog/catalogShared";
import { safeUrl } from "../Catalog/food/foodShared";
import { parseSocials } from "./socialLinks";
import { OrigenBadge } from "./ui";
import { ESTADOS, ESTADO_LABEL, estadoOf, updateRecord } from "./partnersShared";

export interface LinkField {
  key: string;
  label: string;
  current: string;
  options: { id: string; label: string }[];
}

interface Props {
  model: "Partner" | "Business";
  record: { id: string; creadoPorSistema?: boolean | null; estado?: EstadoAlta | null; validado?: boolean | null; notas?: string | null };
  info: [string, string | null | undefined][];
  links?: LinkField[];
  onSaved: () => Promise<void>;
  onClose: () => void;
}

/** Detalle de un alta: datos recibidos, estado, validación manual, notas y vínculos. */
export default function RecordPanel({ model, record, info, links = [], onSaved, onClose }: Props) {
  const [estado, setEstado] = useState<EstadoAlta>(estadoOf(record));
  const [validado, setValidado] = useState(record.validado === true);
  const [notas, setNotas] = useState(record.notas ?? "");
  const [linked, setLinked] = useState<Record<string, string>>(() => Object.fromEntries(links.map((l) => [l.key, l.current])));
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      // Solo se envían los vínculos que cambiaron; null desvincula sin borrar nada.
      const changed = Object.fromEntries(
        links.filter((l) => linked[l.key] !== l.current).map((l) => [l.key, linked[l.key] || null]),
      );
      await updateRecord(model, { id: record.id, estado, validado, notas: notas.trim() || null, ...changed });
      toast.success("Cambios guardados");
      await onSaved();
      onClose();
    } catch {
      toast.error("No se pudieron guardar los cambios. Inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ fontSize: 14, color: "#18372e" }}>
      {model === "Partner" && (
        <div style={{ borderBottom: "1px solid #F2E5C8", padding: "8px 0" }}>
          <div style={{ fontSize: 11, color: "#71837a", textTransform: "uppercase", letterSpacing: 0.5 }}>Origen del alta</div>
          <div style={{ marginTop: 4 }}><OrigenBadge record={record} /></div>
        </div>
      )}
      {info.map(([label, value]) => {
        const url = safeUrl(value);
        return (
          <div key={label} style={{ borderBottom: "1px solid #F2E5C8", padding: "8px 0" }}>
            <div style={{ fontSize: 11, color: "#71837a", textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</div>
            <div style={{ marginTop: 2, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {label === "Redes" && value ? (
                parseSocials(value).map((s, i) => (
                  <div key={i}>
                    {s.network && `${s.network}: `}
                    {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: "#009D91" }}>{s.handle}</a> : s.handle}
                  </div>
                ))
              ) : url ? <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: "#009D91" }}>{value}</a> : value || "—"}
            </div>
          </div>
        );
      })}

      {links.map((l) => (
        <div key={l.key} style={{ marginTop: 16 }}>
          <label style={labelStyle} htmlFor={l.key}>{l.label}</label>
          <select id={l.key} style={inputStyle} value={linked[l.key]} onChange={(e) => setLinked((prev) => ({ ...prev, [l.key]: e.target.value }))}>
            <option value="">Sin vincular</option>
            {l.current && !l.options.some((o) => o.id === l.current) && <option value={l.current}>Registro no encontrado ({l.current})</option>}
            {l.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
      ))}

      <div style={{ marginTop: 16 }}>
        <label style={labelStyle} htmlFor="estado">Estado</label>
        <select id="estado" style={inputStyle} value={estado} onChange={(e) => setEstado(e.target.value as EstadoAlta)}>
          {ESTADOS.map((s) => <option key={s} value={s}>{ESTADO_LABEL[s]}</option>)}
        </select>
      </div>
      <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 16, cursor: "pointer" }}>
        <input type="checkbox" checked={validado} onChange={(e) => setValidado(e.target.checked)} />
        Validado manualmente
      </label>
      <div style={{ marginTop: 16 }}>
        <label style={labelStyle} htmlFor="notas">Notas</label>
        <textarea id="notas" style={{ ...inputStyle, resize: "vertical", minHeight: 80 }} value={notas} onChange={(e) => setNotas(e.target.value)} />
      </div>

      <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
        <button onClick={onClose} style={{ flex: 1, padding: "10px 18px", background: "white", color: "#064E3B", border: "1px solid #e8e4da", borderRadius: 8, cursor: "pointer", fontWeight: 600 }}>Cancelar</button>
        <button onClick={() => void handleSave()} disabled={saving} style={{ flex: 1, padding: "10px 18px", background: "#064E3B", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700 }}>
          {saving ? "Guardando..." : "Guardar"}
        </button>
      </div>
    </div>
  );
}
