import { useState } from "react";
import SearchBar from "../../../components/ui/SearchBar";
import { selectStyle } from "../Catalog/catalogShared";
import { EstadoBadge, Table } from "./ui";
import {
  BUSINESS_TIPOS, BUSINESS_TIPO_LABEL, ESTADOS, ESTADO_LABEL, actionButton, destinoName, estadoOf, fecha, norm, type PartnersData,
} from "./partnersShared";

export default function BusinessTab({ data, onOpen }: { data: PartnersData; onOpen: (id: string) => void }) {
  const [search, setSearch] = useState("");
  const [estado, setEstado] = useState("");
  const [tipo, setTipo] = useState("");
  const [slug, setSlug] = useState("");
  const slugs = [...new Set(data.businesses.map((b) => b.destinoSlug).filter((s): s is string => !!s))].sort();

  const q = norm(search.trim());
  const filtered = data.businesses.filter((b) =>
    (!q || [b.nombre, b.contacto, b.email].some((v) => norm(v).includes(q))) &&
    (!estado || estadoOf(b) === estado) &&
    (!tipo || b.tipo === tipo) &&
    (!slug || b.destinoSlug === slug));

  return (
    <div>
      <SearchBar value={search} onChange={setSearch} placeholder="Buscar por nombre, contacto o correo...">
        <select aria-label="Estado" style={selectStyle} value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          {ESTADOS.map((s) => <option key={s} value={s}>{ESTADO_LABEL[s]}</option>)}
        </select>
        <select aria-label="Tipo" style={selectStyle} value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">Todos los tipos</option>
          {BUSINESS_TIPOS.map((t) => <option key={t} value={t}>{BUSINESS_TIPO_LABEL[t]}</option>)}
        </select>
        <select aria-label="Ciudad" style={selectStyle} value={slug} onChange={(e) => setSlug(e.target.value)}>
          <option value="">Todas las ciudades</option>
          {slugs.map((s) => <option key={s} value={s}>{destinoName(data.destinos, s)}</option>)}
        </select>
      </SearchBar>

      <Table
        head={["Fecha", "Negocio", "Tipo", "Ciudad", "Vínculos", "Estado", "Validado", "Acciones"]}
        empty={data.businesses.length ? "Ningún negocio coincide con los filtros." : "Aún no hay negocios registrados."}
        rows={filtered.map((b) => ({
          key: b.id,
          cells: [
            fecha(b.createdAt),
            <div><b style={{ color: "#064E3B" }}>{b.nombre}</b><div style={{ fontSize: 12, color: "#5a7566" }}>{b.email}</div></div>,
            BUSINESS_TIPO_LABEL[b.tipo] ?? b.tipo,
            destinoName(data.destinos, b.destinoSlug),
            [b.foodVenueId && "Gastronomía", b.activityId && "Tour", b.serviceProviderId && "Proveedor"].filter(Boolean).join(", ") || "—",
            <EstadoBadge record={b} />,
            b.validado ? "Sí" : "No",
            <button style={actionButton} onClick={() => onOpen(b.id)}>Ver detalle</button>,
          ],
        }))}
      />
    </div>
  );
}
