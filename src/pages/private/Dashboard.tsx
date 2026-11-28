import { useAppSelector } from "../../stores/hooks";
import { MapPin, Route, Building2, Users } from "lucide-react";

const STATS = [
  { label: "Destinos", value: "35", icon: MapPin, color: "#009D91" },
  { label: "Rutas", value: "9", icon: Route, color: "#064E3B" },
  { label: "Organizaciones", value: "0", icon: Building2, color: "#FFC928" },
  { label: "Usuarios activos", value: "1", icon: Users, color: "#F2E5C8" },
];

export default function Dashboard() {
  const user = useAppSelector(s => s.auth.user);

  return (
    <div>
      <h1 style={{ margin: "0 0 4px", fontSize: 28, fontWeight: 700, color: "#064E3B" }}>
        Bienvenido 👋
      </h1>
      <p style={{ margin: "0 0 32px", color: "#5a7566" }}>
        {user?.email ?? "Administrador"} · Panel de gestión RutaBrasil
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 20 }}>
        {STATS.map(({ label, value, icon: Icon, color }) => (
          <div key={label} style={{
            background: "white",
            border: "1px solid #F2E5C8",
            borderRadius: 12,
            padding: "24px 20px",
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}>
            <div style={{
              width: 48, height: 48, borderRadius: 12,
              background: color === "#F2E5C8" ? "#F2E5C8" : `${color}18`,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <Icon size={22} color={color === "#F2E5C8" ? "#064E3B" : color} />
            </div>
            <div>
              <div style={{ fontSize: 28, fontWeight: 800, color: "#064E3B", lineHeight: 1 }}>{value}</div>
              <div style={{ fontSize: 13, color: "#5a7566", marginTop: 4 }}>{label}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 40, background: "#064E3B", borderRadius: 16, padding: 32, color: "white" }}>
        <h2 style={{ margin: "0 0 8px", fontSize: 20 }}>AppSync GraphQL</h2>
        <p style={{ margin: "0 0 16px", opacity: 0.8, fontSize: 14 }}>Backend desplegado en AWS us-east-2</p>
        <code style={{ fontSize: 12, opacity: 0.7, fontFamily: "monospace" }}>
          https://gw6nml3nzfgqfo3ffyb3jqj3rm.appsync-api.us-east-2.amazonaws.com/graphql
        </code>
      </div>
    </div>
  );
}
