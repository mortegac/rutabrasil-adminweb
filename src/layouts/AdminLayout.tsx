import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { signOut } from "aws-amplify/auth";
import { useAppDispatch } from "../stores/hooks";
import { clearUser } from "../stores/auth/authSlice";
import { PATHS } from "../router/paths";
import {
  LayoutDashboard, MapPin, Route, Building2, LogOut,
} from "lucide-react";

const NAV = [
  { to: PATHS.DASHBOARD, label: "Dashboard", icon: LayoutDashboard },
  { to: PATHS.DESTINATIONS, label: "Destinos", icon: MapPin },
  { to: PATHS.RUTAS, label: "Rutas", icon: Route },
  { to: PATHS.ORGANIZATIONS, label: "Organizaciones", icon: Building2 },
];

export default function AdminLayout() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  async function handleLogout() {
    await signOut();
    dispatch(clearUser());
    navigate(PATHS.LOGIN);
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      {/* Sidebar */}
      <aside style={{
        width: 240,
        background: "#064E3B",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        position: "fixed",
        inset: "0 auto 0 0",
        zIndex: 10,
      }}>
        {/* Logo */}
        <div style={{ padding: "24px 20px 16px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
          <img src="/logo.png" alt="RutaBrasil" style={{ width: 160, display: "block" }} />
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: "16px 0", overflowY: "auto" }}>
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === PATHS.DASHBOARD}
              style={({ isActive }) => ({
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 20px",
                color: isActive ? "#FFC928" : "rgba(255,255,255,0.85)",
                background: isActive ? "rgba(255,201,40,0.12)" : "transparent",
                textDecoration: "none",
                fontSize: 14,
                fontWeight: isActive ? 600 : 400,
                borderLeft: isActive ? "3px solid #FFC928" : "3px solid transparent",
                transition: "all 0.15s",
              })}
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Logout */}
        <div style={{ padding: 16, borderTop: "1px solid rgba(255,255,255,0.1)" }}>
          <button
            onClick={handleLogout}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 14px",
              background: "#FFC928",
              color: "#064E3B",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            <LogOut size={16} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main style={{ flex: 1, marginLeft: 240, padding: 32, minHeight: "100vh", background: "#fffdf8" }}>
        <Outlet />
      </main>
    </div>
  );
}
