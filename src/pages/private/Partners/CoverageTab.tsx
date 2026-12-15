import { useState } from "react";
import { toast } from "react-toastify";
import SearchBar from "../../../components/ui/SearchBar";
import { selectStyle } from "../Catalog/catalogShared";
import { FOOD_TIPO_LABEL, parseObject, parseStrings } from "../Catalog/food/foodShared";
import { EstadoBadge, Table } from "./ui";
import { actionButton, createBusiness, norm, type PartnersData } from "./partnersShared";

interface Entry {
  id: string;
  kind: "foodVenueId" | "activityId";
  nombre: string;
  categoria: string;
  destino: string;
  destinoId: string;
  /** Datos con los que se prellena un negocio nuevo. */
  prefill: Record<string, unknown>;
}

interface Props { data: PartnersData; reload: () => Promise<void>; onOpen: (id: string) => void }

export default function CoverageTab({ data, reload, onOpen }: Props) {
  const [destinoId, setDestinoId] = useState("");
  const [kind, setKind] = useState("");
  const [linked, setLinked] = useState("");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState("");

  const destino = (id: string | undefined) => data.destinos.find((d) => d.id === id);
  const places = new Map(data.places.map((p) => [p.id, p]));

  const entries: Entry[] = [
    ...data.venues.map((v): Entry => {
      const d = destino(v.destinoId);
      return {
        id: v.id, kind: "foodVenueId", nombre: v.nombre, categoria: FOOD_TIPO_LABEL[v.tipo] ?? v.tipo,
        destino: d?.nombre ?? "Sin destino", destinoId: v.destinoId,
        prefill: {
          tipo: "RESTAURANTE", destinoSlug: d?.slug, direccion: v.direccion, sitioWeb: v.sitioWeb,
          telefono: parseStrings(v.telefonosJson)[0], redes: Object.values(parseObject(v.redesJson)).join(", "),
        },
      };
    }),
    ...data.tours.map((t): Entry => {
      const d = destino(places.get(t.placeId)?.destinoId);
      return {
        id: t.id, kind: "activityId", nombre: t.nombre, categoria: t.tipo === "AVENTURA" ? "Aventura" : "Tour",
        destino: d?.nombre ?? "Sin destino", destinoId: d?.id ?? "",
        prefill: { tipo: "OPERADOR", destinoSlug: d?.slug },
      };
    }),
  ].sort((a, b) => a.destino.localeCompare(b.destino, "es") || a.nombre.localeCompare(b.nombre, "es"));

  const businessOf = (e: Entry) => data.businesses.find((b) => b[e.kind] === e.id);
  const q = norm(search.trim());
  const filtered = entries.filter((e) =>
    (!destinoId || e.destinoId === destinoId) &&
    (!kind || e.kind === kind) &&
    (!linked || String(!!businessOf(e)) === linked) &&
    (!q || norm(e.nombre).includes(q)));
  const conNegocio = filtered.filter(businessOf).length;

  async function handleCreate(e: Entry) {
    setCreating(e.id);
    try {
      const id = await createBusiness({ ...e.prefill, nombre: e.nombre, [e.kind]: e.id, estado: "PENDIENTE", validado: false });
      toast.success("Negocio creado como pendiente");
      await reload();
      onOpen(id);
    } catch {
      toast.error(`No se pudo crear el negocio para ${e.nombre}. Inténtalo de nuevo.`);
    } finally {
      setCreating("");
    }
  }

  return (
    <div>
      <SearchBar value={search} onChange={setSearch} placeholder="Buscar local o tour...">
        <select aria-label="Destino" style={selectStyle} value={destinoId} onChange={(e) => setDestinoId(e.target.value)}>
          <option value="">Todos los destinos</option>
          {data.destinos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
        </select>
        <select aria-label="Categoría" style={selectStyle} value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Gastronomía y tours</option>
          <option value="foodVenueId">Gastronomía</option>
          <option value="activityId">Tours y aventura</option>
        </select>
        <select aria-label="Vínculo" style={selectStyle} value={linked} onChange={(e) => setLinked(e.target.value)}>
          <option value="">Con o sin negocio</option>
          <option value="true">Vinculados</option>
          <option value="false">Sin vincular</option>
        </select>
      </SearchBar>

      <p style={{ margin: "0 0 12px", fontSize: 13, color: "#5a7566" }}>{conNegocio} de {filtered.length} registros del catálogo tienen un negocio vinculado.</p>

      <Table
        head={["Destino", "Nombre", "Categoría", "Negocio", "Acciones"]}
        empty={entries.length ? "Ningún registro coincide con los filtros." : "Aún no hay locales ni tours en el catálogo."}
        rows={filtered.map((e) => {
          const b = businessOf(e);
          return {
            key: e.id,
            cells: [
              e.destino,
              <b style={{ color: "#064E3B" }}>{e.nombre}</b>,
              e.categoria,
              b ? <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>{b.nombre} <EstadoBadge record={b} /></span> : "Sin vincular",
              b
                ? <button style={actionButton} onClick={() => onOpen(b.id)}>Ver negocio</button>
                : <button style={actionButton} disabled={!!creating} onClick={() => void handleCreate(e)}>{creating === e.id ? "Creando..." : "Crear negocio"}</button>,
            ],
          };
        })}
      />
    </div>
  );
}
