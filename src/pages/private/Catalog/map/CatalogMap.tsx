// Mapa real (MapLibre GL, estilo OpenFreeMap «liberty», igual que VenueMap) de un destino:
// pines circulares por tipo con clustering, geocercas por zona (oficial o envolvente aproximada)
// y tarjeta flotante con enlace al detalle normalizado. El mapa se crea una sola vez; los datos se actualizan con setData.
import { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { client } from "../../../../lib/amplify-client";
import type { Place } from "../../../../types/schema";
import SlideOver from "../../../../components/ui/SlideOver";
import PlaceDetail from "../detail/PlaceDetail";
import { PLACE_EXTRA_FIELDS } from "../catalogShared";
import { boundsCenter, envelope, geomBounds, mergeBounds, parseGeometry, type Bounds, type Geom, type Pos } from "./geo";
import { TIPO_LABEL, iconId, renderPinImage } from "./placeIcons";
import { buildPlaceCard } from "./placeCard";

const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const TEAL = "#009D91", ORANGE = "#e8721f";

const Q_PLACES = `query PlacesByDestino($destinoId: ID!) {
  placesByDestino(destinoId: $destinoId, limit: 300) { items { id destinoId nombre tipo zona lat lon descripcion destacado costoAccesoBRL horario notas ${PLACE_EXTRA_FIELDS} } }
}`;
const Q_ZONES = `query ZonesByDestino($destinoId: ID!) {
  zonesByDestino(destinoId: $destinoId, limit: 200) { items { zona geojson origen verificadoEn } }
}`;

interface Zone { zona: string; geom: Geom; aprox: boolean; origen: string; bounds: Bounds }
interface Props { destinoId: string; destinoNombre: string; onOpenCatalog?: () => void; initialPlaces?: Place[]; initialZones?: { zona: string; geojson: unknown; origen?: string }[] }

const hasCoords = (p: Place): p is Place & { lat: number; lon: number } => typeof p.lat === "number" && typeof p.lon === "number";
const NO_ZONE = "Sin zona";

function buildZones(places: Place[], raw: { zona: string; geojson: unknown; origen?: string | null }[]): Zone[] {
  const out = new Map<string, Zone>();
  for (const r of raw) {
    const geom = parseGeometry(r.geojson);
    if (geom && r.zona) out.set(r.zona, { zona: r.zona, geom, aprox: false, origen: r.origen ?? "OSM", bounds: geomBounds(geom) });
  }
  const pts = new Map<string, Pos[]>();
  for (const p of places) if (hasCoords(p)) pts.set(p.zona || NO_ZONE, [...(pts.get(p.zona || NO_ZONE) ?? []), [p.lon, p.lat]]);
  for (const [zona, list] of pts) {
    if (out.has(zona) || zona === NO_ZONE) continue;
    const geom = envelope(list);
    if (geom) out.set(zona, { zona, geom, aprox: true, origen: "ENVOLVENTE", bounds: geomBounds(geom) });
  }
  return [...out.values()].sort((a, b) => a.zona.localeCompare(b.zona, "es"));
}

export default function CatalogMap({ destinoId, destinoNombre, onOpenCatalog, initialPlaces, initialZones }: Props) {
  const [places, setPlaces] = useState<Place[]>(initialPlaces ?? []);
  const [rawZones, setRawZones] = useState(initialZones ?? []);
  const [loading, setLoading] = useState(!initialPlaces);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<Place | null>(null);
  const [ready, setReady] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const placesRef = useRef<Map<string, Place>>(new Map());
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selected;

  // Carga de lugares y geocercas (las geocercas son opcionales: si el modelo no existe se usan envolventes)
  useEffect(() => {
    if (initialPlaces) return;
    let alive = true;
    setSelected(null); setLoading(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const gql = (query: string) => (client as any).graphql({ query, variables: { destinoId } });
    gql(Q_PLACES).then((r: { data?: { placesByDestino?: { items?: Place[] } } }) => { if (alive) setPlaces(r.data?.placesByDestino?.items ?? []); })
      .catch(() => { if (alive) setPlaces([]); })
      .finally(() => { if (alive) setLoading(false); });
    gql(Q_ZONES).then((r: { data?: { zonesByDestino?: { items?: typeof rawZones } } }) => { if (alive) setRawZones(r.data?.zonesByDestino?.items ?? []); })
      .catch(() => { if (alive) setRawZones([]); });
    return () => { alive = false; };
  }, [destinoId, initialPlaces]);

  const zones = useMemo(() => buildZones(places, rawZones), [places, rawZones]);
  const located = useMemo(() => places.filter(hasCoords), [places]);


  // Creación única del mapa
  useEffect(() => {
    if (!box.current) return;
    const map = new maplibregl.Map({ container: box.current, style: STYLE, center: [-43.2, -22.9], zoom: 9, cooperativeGestures: true });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    const timer = setTimeout(() => map.resize(), 350);

    map.on("load", () => {
      for (const t of Object.keys(TIPO_LABEL)) { const img = renderPinImage(t); if (img) map.addImage(iconId(t), img, { pixelRatio: 2 }); }
      map.addSource("zonas", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addSource("zonas-label", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addSource("lugares", { type: "geojson", data: { type: "FeatureCollection", features: [] }, cluster: true, clusterRadius: 48, clusterMaxZoom: 14 });
      const color = ["case", ["get", "aprox"], ORANGE, TEAL] as unknown as maplibregl.ExpressionSpecification;
      map.addLayer({ id: "zonas-fill", type: "fill", source: "zonas", paint: { "fill-color": color, "fill-opacity": ["case", ["get", "sel"], 0.32, 0.14] } });
      map.addLayer({ id: "zonas-line", type: "line", source: "zonas", paint: { "line-color": color, "line-width": ["case", ["get", "sel"], 3, 1.5], "line-dasharray": [2, 1] } });
      map.addLayer({ id: "zonas-name", type: "symbol", source: "zonas-label", layout: { "text-field": ["get", "label"], "text-font": ["Noto Sans Bold"], "text-size": 12, "text-allow-overlap": false },
        paint: { "text-color": "#064E3B", "text-halo-color": "#fff", "text-halo-width": 1.6 } });
      map.addLayer({ id: "clusters", type: "circle", source: "lugares", filter: ["has", "point_count"],
        paint: { "circle-color": "#064E3B", "circle-stroke-color": "#fff", "circle-stroke-width": 3, "circle-radius": ["step", ["get", "point_count"], 16, 10, 20, 30, 25] } });
      map.addLayer({ id: "cluster-count", type: "symbol", source: "lugares", filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 13, "text-allow-overlap": true }, paint: { "text-color": "#fff" } });
      map.addLayer({ id: "pines", type: "symbol", source: "lugares", filter: ["!", ["has", "point_count"]],
        layout: { "icon-image": ["get", "icon"], "icon-allow-overlap": true, "icon-size": 1 } });
      setReady(true);
    });

    let pinned = false;
    const show = (id: string, lngLat: maplibregl.LngLatLike, pin: boolean) => {
      const p = placesRef.current.get(id); if (!p) return;
      popupRef.current?.remove();
      const popup = new maplibregl.Popup({ offset: 22, closeButton: pin, maxWidth: "260px", className: "rb-card" })
        .setLngLat(lngLat).setDOMContent(buildPlaceCard(p, () => setDetail(p))).addTo(map);
      pinned = pin;
      popup.on("close", () => { if (popupRef.current === popup) pinned = false; });
      popupRef.current = popup;
    };
    const pinFeature = (e: maplibregl.MapLayerMouseEvent) => {
      const f = e.features?.[0]; if (!f) return null;
      const coords = (f.geometry as GeoJSON.Point).coordinates as [number, number];
      return { id: String(f.properties?.id), coords };
    };
    map.on("mouseenter", "pines", (e) => { map.getCanvas().style.cursor = "pointer"; const f = pinFeature(e); if (f && !pinned) show(f.id, f.coords, false); });
    map.on("mouseleave", "pines", () => { map.getCanvas().style.cursor = ""; if (!pinned) { popupRef.current?.remove(); popupRef.current = null; } });
    map.on("click", "pines", (e) => { const f = pinFeature(e); if (f) show(f.id, f.coords, true); });
    map.on("mouseenter", "clusters", () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", "clusters", () => { map.getCanvas().style.cursor = ""; });
    map.on("click", "clusters", async (e) => {
      const f = map.queryRenderedFeatures(e.point, { layers: ["clusters"] })[0]; if (!f) return;
      const src = map.getSource("lugares") as maplibregl.GeoJSONSource;
      const zoom = await src.getClusterExpansionZoom(Number(f.properties?.cluster_id));
      map.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom });
    });
    map.on("click", "zonas-fill", (e) => {
      if (map.queryRenderedFeatures(e.point, { layers: ["pines", "clusters"] }).length) return;
      const z = e.features?.[0]?.properties?.zona; if (typeof z === "string") setSelected((cur) => (cur === z ? null : z));
    });
    map.on("mouseenter", "zonas-fill", () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", "zonas-fill", () => { map.getCanvas().style.cursor = ""; });

    return () => { clearTimeout(timer); popupRef.current?.remove(); map.remove(); mapRef.current = null; setReady(false); };
  }, []);

  // Datos de pines y zonas
  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return;
    placesRef.current = new Map(places.map((p) => [p.id, p]));
    popupRef.current?.remove();
    (map.getSource("lugares") as maplibregl.GeoJSONSource).setData({
      type: "FeatureCollection",
      features: located.map((p) => ({ type: "Feature", geometry: { type: "Point", coordinates: [p.lon, p.lat] }, properties: { id: p.id, icon: iconId(p.tipo) } })),
    });
    // Los pines de otras zonas se atenúan al elegir una: se filtran en la lista, no en el mapa
  }, [places, located, ready]);

  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return;
    (map.getSource("zonas") as maplibregl.GeoJSONSource).setData({
      type: "FeatureCollection",
      features: zones.map((z) => ({ type: "Feature", geometry: z.geom, properties: { zona: z.zona, aprox: z.aprox, sel: z.zona === selected } })),
    });
    (map.getSource("zonas-label") as maplibregl.GeoJSONSource).setData({
      type: "FeatureCollection",
      features: zones.map((z) => ({ type: "Feature", geometry: { type: "Point", coordinates: boundsCenter(z.bounds) }, properties: { label: z.aprox ? `${z.zona} (aprox.)` : z.zona } })),
    });
  }, [zones, selected, ready]);

  // Encuadre: a la zona elegida o a todo el destino
  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return;
    const sel = zones.find((z) => z.zona === selected);
    const b = sel?.bounds ?? mergeBounds([...zones.map((z) => z.bounds), ...located.map((p): Bounds => [p.lon, p.lat, p.lon, p.lat])]);
    if (b) map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 50, maxZoom: 15, duration: 600 });
  }, [selected, zones, located, ready]);

  const listed = places.filter((p) => !selected || (p.zona || NO_ZONE) === selected);
  const chip = (on: boolean): React.CSSProperties => ({ padding: "5px 11px", borderRadius: 20, border: `1px solid ${on ? "#064E3B" : "#e8e4da"}`, background: on ? "#064E3B" : "white", color: on ? "white" : "#18372e", fontSize: 12, fontWeight: 700, cursor: "pointer" });

  return (
    <div style={{ background: "white", border: "1px solid #F2E5C8", borderRadius: 14, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div>
          <div style={{ fontWeight: 800, color: "#064E3B", fontSize: 18 }}>{destinoNombre}</div>
          <div style={{ fontSize: 12, color: "#5a7566" }}>
            {loading ? "Cargando…" : `${located.length} lugares en el mapa · ${zones.length} zonas`}
            {!loading && places.length > located.length ? ` · ${places.length - located.length} sin coordenadas` : ""}
          </div>
        </div>
        {onOpenCatalog && (
          <button onClick={onOpenCatalog} style={{ padding: "8px 14px", background: "#064E3B", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 12 }}>Ver catálogo →</button>
        )}
      </div>
      <div role="group" aria-label="Filtrar por zona" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
        <button type="button" aria-pressed={!selected} style={chip(!selected)} onClick={() => setSelected(null)}>Todas</button>
        {zones.map((z) => (
          <button key={z.zona} type="button" aria-pressed={selected === z.zona} style={chip(selected === z.zona)} onClick={() => setSelected(selected === z.zona ? null : z.zona)}>
            {z.zona}{z.aprox ? " (aprox.)" : ""}
          </button>
        ))}
      </div>
      <div ref={box} role="region" aria-label={`Mapa de ${destinoNombre} con ${located.length} lugares y ${zones.length} zonas. La lista de lugares está debajo del mapa.`}
        style={{ width: "100%", height: 460, border: "1px solid #F2E5C8", borderRadius: 10, isolation: "isolate", overflow: "hidden" }} />
      <div style={{ display: "flex", gap: 14, fontSize: 11, color: "#5a7566", margin: "8px 0", flexWrap: "wrap" }}>
        <span><span style={{ display: "inline-block", width: 10, height: 10, background: `${TEAL}55`, border: `1.5px solid ${TEAL}`, marginRight: 4 }} />Zona con límite oficial</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, background: `${ORANGE}55`, border: `1.5px dashed ${ORANGE}`, marginRight: 4 }} />Zona aproximada (calculada con sus lugares)</span>
      </div>
      <ul aria-label="Lista de lugares" style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 220, overflowY: "auto", borderTop: "1px solid #F2E5C8" }}>
        {listed.map((p) => (
          <li key={p.id} style={{ borderBottom: "1px solid #f5efe0" }}>
            <button type="button" onClick={() => setDetail(p)} style={{ width: "100%", textAlign: "left", background: "none", border: "none", padding: "7px 4px", cursor: "pointer", fontSize: 13, color: "#18372e", display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span style={{ fontWeight: 700 }}>{p.nombre}</span>
              <span style={{ color: "#5a7566", fontSize: 12 }}>{[p.tipo ? TIPO_LABEL[p.tipo] ?? p.tipo : "", p.zona].filter(Boolean).join(" · ")}{hasCoords(p) ? "" : " · sin coordenadas"}</span>
            </button>
          </li>
        ))}
        {!loading && listed.length === 0 && <li style={{ padding: 12, color: "#5a7566", fontSize: 13 }}>No hay lugares para mostrar.</li>}
      </ul>
      <SlideOver open={!!detail} onClose={() => setDetail(null)} title={detail?.nombre ?? "Lugar"} width={520}>
        {detail && <PlaceDetail place={detail} destinoNombre={destinoNombre} />}
      </SlideOver>
    </div>
  );
}
