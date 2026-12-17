import { useState } from "react";
import SearchBar from "../../../components/ui/SearchBar";
import SlideOver from "../../../components/ui/SlideOver";
import { selectStyle } from "../Catalog/catalogShared";
import RecordPanel from "./RecordPanel";
import { EstadoBadge, OrigenBadge, Table } from "./ui";
import { ESTADOS, ESTADO_LABEL, actionButton, estadoOf, origenOf, fecha, norm, type PartnersData } from "./partnersShared";

export default function PartnersTab({ data, reload }: { data: PartnersData; reload: () => Promise<void> }) {
  const [search, setSearch] = useState("");
  const [estado, setEstado] = useState("");
  const [perfil, setPerfil] = useState("");
  const [validado, setValidado] = useState("");
  const [origen, setOrigen] = useState("");
  const [openId, setOpenId] = useState("");
  const open = data.partners.find((p) => p.id === openId);
  const perfiles = [...new Set(data.partners.map((p) => p.tipoPerfil).filter((p): p is string => !!p))].sort();

  const q = norm(search.trim());
  const filtered = data.partners.filter((p) =>
    (!q || [p.nombre, p.email, p.pais].some((v) => norm(v).includes(q))) &&
    (!estado || estadoOf(p) === estado) &&
    (!perfil || p.tipoPerfil === perfil) &&
    (!origen || origenOf(p) === origen) &&
    (!validado || String(p.validado === true) === validado));

  return (
    <div>
      <SearchBar value={search} onChange={setSearch} placeholder="Buscar por nombre, correo o país...">
        <select aria-label="Estado" style={selectStyle} value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          {ESTADOS.map((s) => <option key={s} value={s}>{ESTADO_LABEL[s]}</option>)}
        </select>
        <select aria-label="Perfil" style={selectStyle} value={perfil} onChange={(e) => setPerfil(e.target.value)}>
          <option value="">Todos los perfiles</option>
          {perfiles.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select aria-label="Validación" style={selectStyle} value={validado} onChange={(e) => setValidado(e.target.value)}>
          <option value="">Con o sin validar</option>
          <option value="true">Validados</option>
          <option value="false">Sin validar</option>
        </select>
        <select aria-label="Origen" style={selectStyle} value={origen} onChange={(e) => setOrigen(e.target.value)}>
          <option value="">Todos los orígenes</option>
          <option value="SISTEMA">Sistema</option>
          <option value="MANUAL">Manual</option>
        </select>
      </SearchBar>

      <Table
        head={["Fecha", "Nombre", "Perfil", "País", "Estado", "Validado", "Origen", "Acciones"]}
        empty={data.partners.length ? "Ningún partner coincide con los filtros." : "Aún no hay solicitudes de partners."}
        rows={filtered.map((p) => ({
          key: p.id,
          cells: [
            fecha(p.createdAt),
            <div><b style={{ color: "#064E3B" }}>{p.nombre}</b><div style={{ fontSize: 12, color: "#5a7566" }}>{p.email}</div></div>,
            p.tipoPerfil || "—",
            p.pais || "—",
            <EstadoBadge record={p} />,
            p.validado ? "Sí" : "No",
            <OrigenBadge record={p} />,
            <button style={actionButton} onClick={() => setOpenId(p.id)}>Ver detalle</button>,
          ],
        }))}
      />

      <SlideOver open={!!open} onClose={() => setOpenId("")} title={open?.nombre ?? ""} width={540}>
        {open && (
          <RecordPanel
            key={open.id}
            model="Partner"
            record={open}
            onSaved={reload}
            onClose={() => setOpenId("")}
            info={[
              ["Correo", open.email], ["Teléfono", open.telefono], ["País", open.pais], ["Perfil", open.tipoPerfil],
              ["Redes", open.redes], ["Audiencia", open.audiencia], ["Mensaje", open.mensaje],
              ["Fecha de solicitud", fecha(open.createdAt)], ["Consentimiento", fecha(open.consentAt)], ["Versión de la política", open.policyVersion],
            ]}
          />
        )}
      </SlideOver>
    </div>
  );
}
