import type { Destination } from "../../../../types/schema";
import { fieldRow, inputStyle, labelStyle } from "../catalogShared";
import { EMERGENCY_TIPOS, EMERGENCY_TIPO_LABEL, type EmergencyForm, type FormErrors } from "./emergencyShared";

interface Props {
  form: EmergencyForm;
  errors: FormErrors;
  destinations: Destination[];
  zonas: string[];
  saving: boolean;
  isEdit: boolean;
  onChange: <K extends keyof EmergencyForm>(key: K, val: EmergencyForm[K]) => void;
  onSave: () => void;
  onCancel: () => void;
}

const errStyle: React.CSSProperties = { color: "#b91c1c", fontSize: 12, marginTop: 4 };

export default function EmergencyFormPanel({ form, errors, destinations, zonas, saving, isEdit, onChange, onSave, onCancel }: Props) {
  const field = (k: keyof EmergencyForm, label: string, node: React.ReactNode) => (
    <div style={{ marginBottom: 16 }}>
      <label style={labelStyle} htmlFor={`em-${k}`}>{label}</label>
      {node}
      {errors[k] && <div role="alert" style={errStyle}>{errors[k]}</div>}
    </div>
  );
  const input = (k: keyof EmergencyForm, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input id={`em-${k}`} style={{ ...inputStyle, ...(errors[k] ? { borderColor: "#b91c1c" } : {}) }} aria-invalid={!!errors[k]} value={form[k]} onChange={(e) => onChange(k, e.target.value as never)} {...extra} />
  );
  const area = (k: keyof EmergencyForm, minHeight: number, placeholder?: string) => (
    <textarea id={`em-${k}`} style={{ ...inputStyle, resize: "vertical", minHeight, ...(errors[k] ? { borderColor: "#b91c1c" } : {}) }} aria-invalid={!!errors[k]} value={form[k]} placeholder={placeholder} onChange={(e) => onChange(k, e.target.value as never)} />
  );

  return (
    <div>
      <div style={fieldRow}>
        {field("destinoId", "Destino *", (
          <select id="em-destinoId" style={inputStyle} aria-invalid={!!errors.destinoId} value={form.destinoId} onChange={(e) => onChange("destinoId", e.target.value)}>
            <option value="">— Seleccionar —</option>
            {destinations.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        ))}
        {field("tipo", "Tipo *", (
          <select id="em-tipo" style={inputStyle} aria-invalid={!!errors.tipo} value={form.tipo} onChange={(e) => onChange("tipo", e.target.value as EmergencyForm["tipo"])}>
            <option value="">— Seleccionar —</option>
            {EMERGENCY_TIPOS.map((t) => <option key={t} value={t}>{EMERGENCY_TIPO_LABEL[t]}</option>)}
          </select>
        ))}
      </div>
      {field("nombre", "Nombre *", input("nombre", { placeholder: "Policía Militar" }))}
      <div style={fieldRow}>
        {field("zona", "Zona (vacío = todo el destino)", (<>
          {input("zona", { list: "em-zonas", placeholder: "Todo el destino" })}
          <datalist id="em-zonas">{zonas.map((z) => <option key={z} value={z} />)}</datalist>
        </>))}
        {field("telefono", "Teléfono", input("telefono", { placeholder: "190" }))}
      </div>
      {field("direccion", "Dirección", input("direccion"))}
      {field("detalle", "Detalle", area("detalle", 70, "Horarios, cobertura, idiomas de atención"))}
      <div style={fieldRow}>
        {field("lat", "Latitud", input("lat", { type: "number", step: "0.0001", placeholder: "-22.9711" }))}
        {field("lon", "Longitud", input("lon", { type: "number", step: "0.0001", placeholder: "-43.1822" }))}
      </div>
      {field("fuentes", "Fuentes (una URL por línea)", area("fuentes", 60, "https://www.gov.br/..."))}
      {field("verificadoEn", "Verificado el", input("verificadoEn", { type: "date" }))}
      <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
        <button onClick={onCancel} style={{ flex: 1, padding: "10px 18px", background: "white", color: "#064E3B", border: "1px solid #e8e4da", borderRadius: 8, cursor: "pointer", fontWeight: 600 }}>Cancelar</button>
        <button onClick={onSave} disabled={saving} style={{ flex: 1, padding: "10px 18px", background: "#064E3B", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700 }}>
          {saving ? "Guardando..." : isEdit ? "Actualizar" : "Crear"}
        </button>
      </div>
    </div>
  );
}
