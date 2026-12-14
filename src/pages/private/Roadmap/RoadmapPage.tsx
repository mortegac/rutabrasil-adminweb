import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../../lib/amplify-client";
import { usePermissions } from "../../../hooks/usePermissions";

// Roadmap de la plataforma: funcionalidades implementadas y pendientes,
// en cards separadas por categoría, producto digital y estado (RoadmapFeature).

const LIST_FEATURES = `
  query ListRoadmap {
    listRoadmapFeatures(limit: 500) {
      items { id codigo titulo descripcion categoria producto estado fecha orden prioridad }
    }
  }
`;

const SET_PRIORITY = `
  mutation UpdateRoadmapPriority($input: UpdateRoadmapFeatureInput!) { updateRoadmapFeature(input: $input) { id } }
`;

const PRIORIDADES = [
  { key: "ALTA", label: "Alta" },
  { key: "MEDIA", label: "Media" },
  { key: "BAJA", label: "Baja" },
] as const;
type Prioridad = (typeof PRIORIDADES)[number]["key"];

interface Feature {
  prioridad?: Prioridad | null;
  id: string; codigo: string; titulo: string; descripcion: string;
  categoria: string; producto: string;
  estado?: "IMPLEMENTADA" | "EN_PROGRESO" | "PENDIENTE" | null;
  fecha?: string | null; orden?: number | null;
}

const CAT_COLORS: Record<string, string> = {
  Funcionalidad: "#009D91",
  "Producto digital": "#FFC928",
  Marketing: "#e8833a",
  Comunidad: "#7c5cd6",
  Infraestructura: "#4a6fa5",
};
const catColor = (c: string) => CAT_COLORS[c] ?? "#009D91";

const ESTADO_CHIP: Record<string, { bg: string; color: string; label: string }> = {
  IMPLEMENTADA: { bg: "#e7f5ed", color: "#08775b", label: "Implementada" },
  EN_PROGRESO: { bg: "#fff7df", color: "#946400", label: "En progreso" },
  PENDIENTE: { bg: "#f3f1eb", color: "#5a7566", label: "Pendiente" },
};

const fecha = (iso?: string | null) =>
  iso ? new Date(iso + (iso.length === 10 ? "T12:00:00" : "")).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" }) : "";
const mesDe = (iso: string) =>
  new Date(iso + (iso.length === 10 ? "T12:00:00" : "")).toLocaleDateString("es-CL", { month: "long", year: "numeric" });

function Card({ f, onPriority }: { f: Feature; onPriority?: (f: Feature, p: Prioridad) => void }) {
  const chip = ESTADO_CHIP[f.estado ?? "PENDIENTE"];
  return (
    <div style={{
      background: "white", border: "1px solid #e1e8e3", borderTop: `3px solid ${catColor(f.categoria)}`,
      borderRadius: 12, padding: 18, display: "flex", flexDirection: "column", gap: 8, minWidth: 0,
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontFamily: "monospace", fontSize: 13, color: "#5a7566" }}>{f.codigo}</span>
        <span style={{ background: chip.bg, color: chip.color, padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>
          ● {chip.label}
        </span>
      </div>
      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#18352d" }}>{f.titulo}</h3>
      <p style={{ margin: 0, fontSize: 13, color: "#667b72", lineHeight: 1.5, flex: 1 }}>{f.descripcion}</p>
      {onPriority && (
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 700, color: "#064E3B" }}>
          Prioridad
          <select value={f.prioridad ?? "MEDIA"} onChange={(e) => onPriority(f, e.target.value as Prioridad)}
            style={{ border: "1px solid #e8e4da", borderRadius: 6, padding: "4px 8px", fontSize: 12, background: "white", color: "#18372e" }}>
            {PRIORIDADES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </label>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: catColor(f.categoria) }}>{f.categoria}</span>
        <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ background: "#f2e5c8", color: "#064E3B", padding: "2px 8px", borderRadius: 6, fontSize: 11, fontWeight: 600 }}>{f.producto}</span>
          {f.fecha && <span style={{ fontSize: 11, color: "#71837a", fontFamily: "monospace" }}>{fecha(f.fecha)}</span>}
        </span>
      </div>
    </div>
  );
}

function Section({ title, subtitle, items, onPriority }: { title: string; subtitle: string; items: Feature[]; onPriority?: (f: Feature, p: Prioridad) => void }) {
  if (!items.length) return null;
  return (
    <div style={{ background: "white", border: "1px solid #e1e8e3", borderRadius: 13, padding: 22, marginBottom: 16 }}>
      <h2 style={{ margin: 0, fontSize: 17, color: "#18352d" }}>{title}</h2>
      <p style={{ margin: "2px 0 16px", fontSize: 12, color: "#72847c" }}>{subtitle}</p>
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))" }}>
        {items.map((f) => <Card key={f.id} f={f} onPriority={onPriority} />)}
      </div>
    </div>
  );
}

export default function RoadmapPage() {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState("Todas");
  const [tab, setTab] = useState<"pendientes" | "implementadas">("pendientes");
  // La API solo permite editar el roadmap a ADMIN.
  const { isAdmin } = usePermissions();

  async function setPriority(f: Feature, prioridad: Prioridad) {
    const apply = (p?: Prioridad | null) => setFeatures((prev) => prev.map((x) => (x.id === f.id ? { ...x, prioridad: p } : x)));
    apply(prioridad);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (client as any).graphql({ query: SET_PRIORITY, variables: { input: { id: f.id, prioridad } } });
    } catch {
      apply(f.prioridad);
      toast.error(`No se pudo guardar la prioridad de ${f.codigo}`);
    }
  }

  useEffect(() => {
    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const res = await (client as any).graphql({ query: LIST_FEATURES });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const list: Feature[] = (res as any).data?.listRoadmapFeatures?.items ?? [];
        list.sort((a, b) => a.codigo.localeCompare(b.codigo));
        setFeatures(list);
      } catch {
        toast.error("Error cargando el roadmap");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const categorias = useMemo(() => ["Todas", ...new Set(features.map((f) => f.categoria))], [features]);
  const visibles = features.filter((f) => filterCat === "Todas" || f.categoria === filterCat);
  const implementadas = visibles.filter((f) => f.estado === "IMPLEMENTADA");
  const pendientes = visibles.filter((f) => f.estado !== "IMPLEMENTADA");

  // Implementadas agrupadas por mes (desc); pendientes agrupadas por producto digital
  const porMes = useMemo(() => {
    const m = new Map<string, Feature[]>();
    for (const f of implementadas) {
      const key = f.fecha ? mesDe(f.fecha) : "Sin fecha";
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(f);
    }
    return [...m.entries()].sort((a, b) => {
      const fa = a[1][0]?.fecha ?? "", fb = b[1][0]?.fecha ?? "";
      return fb.localeCompare(fa);
    });
  }, [implementadas]);

  // Pendientes por prioridad (alta primero); dentro de cada una, lo que está en progreso va antes.
  const porPrioridad = PRIORIDADES.map((p) => ({
    ...p,
    items: pendientes
      .filter((f) => (f.prioridad ?? "MEDIA") === p.key)
      .sort((a, b) => Number(b.estado === "EN_PROGRESO") - Number(a.estado === "EN_PROGRESO")),
  }));

  if (loading) return <div style={{ textAlign: "center", padding: 60, color: "#5a7566" }}>Cargando roadmap…</div>;

  const totalImpl = features.filter((f) => f.estado === "IMPLEMENTADA").length;
  const pct = features.length ? Math.round((totalImpl / features.length) * 100) : 0;

  return (
    <div style={{ maxWidth: 1600 }}>
      <div style={{ marginBottom: 18 }}>
        <div style={{ color: "#08775b", fontSize: 11, fontWeight: 700, letterSpacing: 1 }}>● ESTADO DE DESARROLLO</div>
        <h1 style={{ fontSize: 28, margin: "5px 0", color: "#064E3B" }}>Roadmap de la plataforma</h1>
        <p style={{ color: "#667b72", margin: 0, fontSize: 14 }}>
          Funcionalidades implementadas y pendientes, agrupadas por categoría, producto digital y estado.
          Las pendientes derivan de la estrategia de marca (Instagram → RutaPlanner).
        </p>
      </div>

      {/* Filtros por categoría */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
        {categorias.map((c) => (
          <button key={c} onClick={() => setFilterCat(c)}
            style={{
              padding: "8px 16px", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600,
              background: filterCat === c ? "#064E3B" : "white",
              color: filterCat === c ? "white" : (c === "Todas" ? "#18352d" : catColor(c)),
              border: filterCat === c ? "1px solid #064E3B" : `1px solid ${c === "Todas" ? "#dce5df" : catColor(c)}`,
            }}>
            {c}
          </button>
        ))}
      </div>

      {/* Métricas */}
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", marginBottom: 18 }}>
        {[
          ["Features totales", String(features.length), "en el roadmap"],
          ["Implementadas", String(totalImpl), `${pct}% del roadmap`],
          ["Pendientes", String(features.length - totalImpl), "productos digitales, marketing y comunidad"],
          ["Productos digitales", String(new Set(features.map((f) => f.producto)).size), "líneas de producto"],
        ].map(([l, v, d]) => (
          <div key={l} style={{ background: "white", border: "1px solid #e1e8e3", borderRadius: 13, padding: 20 }}>
            <div style={{ color: "#72847c", fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5 }}>{l}</div>
            <div style={{ fontSize: 30, fontWeight: 750, color: "#064E3B", margin: "8px 0 4px" }}>{v}</div>
            <span style={{ color: "#72847c", fontSize: 12 }}>{d}</span>
          </div>
        ))}
      </div>

      <div role="tablist" style={{ display: "flex", gap: 8, borderBottom: "2px solid #e1e8e3", marginBottom: 16 }}>
        {([["pendientes", `Pendientes (${pendientes.length})`], ["implementadas", `Implementadas (${implementadas.length})`]] as const).map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            style={{ padding: "10px 16px", border: "none", background: "none", cursor: "pointer", fontSize: 14, fontWeight: 700,
              color: tab === key ? "#064E3B" : "#72847c", borderBottom: tab === key ? "3px solid #FFC928" : "3px solid transparent", marginBottom: -2 }}>
            {label}
          </button>
        ))}
      </div>

      {tab === "pendientes"
        ? porPrioridad.map((p) => (
            <Section key={p.key} title={`Prioridad ${p.label.toLowerCase()}`} subtitle={`${p.items.length} pendientes`}
              items={p.items} onPriority={isAdmin ? setPriority : undefined} />
          ))
        : porMes.map(([mes, items]) => (
            <Section key={mes} title={`Implementadas · ${mes}`} subtitle={`${items.length} features`} items={items} />
          ))}
    </div>
  );
}
