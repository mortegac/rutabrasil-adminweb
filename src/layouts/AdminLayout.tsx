import { useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { signOut } from "aws-amplify/auth";
import { useAppDispatch, useAppSelector } from "../stores/hooks";
import { clearUser } from "../stores/auth/authSlice";
import { PATHS } from "../router/paths";
import {
  LayoutDashboard, MapPin, Route, Building2, LogOut,
  Menu, X, ChevronRight, Bell, BookOpen, Landmark,
  Users, Contact, Plane, Database, Rocket, Bot, Handshake, Megaphone, Receipt, Cloud, Bus } from "lucide-react";
import { usePermissions } from "../hooks/usePermissions";
import RatesTicker from "../components/ui/RatesTicker";

interface NavItem {
  to: string;
  label: string;
  icon: React.ElementType;
  group?: string;
  end?: boolean;
  /** key del modelo Permission (base de datos) que habilita este menú */
  perm?: string;
}

const NAV: NavItem[] = [
  { to: PATHS.DASHBOARD,     label: "Dashboard",      icon: LayoutDashboard, group: "Principal", end: true },
  { to: PATHS.DESTINATIONS,  label: "Destinos",       icon: MapPin,          group: "Contenido" },
  { to: PATHS.RUTAS,         label: "Rutas",          icon: Route,           group: "Contenido" },
  { to: PATHS.LOGISTICA,     label: "Logística",      icon: BookOpen,        group: "Contenido" },
  { to: PATHS.CATALOGO,      label: "Catálogo",       icon: Landmark,        group: "Contenido", perm: "menu.catalogo" },
  { to: PATHS.CATALOGO_CASAS_CAMBIO, label: "Casas de cambio", icon: Landmark, group: "Contenido", perm: "menu.catalogo" },
  { to: PATHS.ORGANIZATIONS, label: "Organizaciones", icon: Building2,       group: "Configuración" },
  { to: PATHS.ADMIN_USUARIOS, label: "Usuarios",      icon: Users,           group: "Administración", perm: "admin.usuarios" },
  { to: PATHS.ADMIN_CLIENTES, label: "Clientes",      icon: Contact,         group: "Administración", perm: "admin.clientes" },
  { to: PATHS.ADMIN_VIAJES,   label: "Viajes",        icon: Plane,           group: "Administración", perm: "admin.viajes" },
  { to: PATHS.ADMIN_FUENTES,  label: "Fuentes",       icon: Database,        group: "Administración", perm: "admin.fuentes" },
  { to: PATHS.ADMIN_PROVEEDORES, label: "Proveedores de servicios", icon: Handshake, group: "Administración", perm: "admin.proveedores" },
  { to: PATHS.ADMIN_AGENTES,  label: "Agentes",       icon: Bot,             group: "Administración", perm: "admin.agentes" },
  { to: PATHS.ADMIN_COSTOS_AWS, label: "Costos AWS",  icon: Receipt,         group: "Administración", perm: "admin.costos-aws" },
  { to: PATHS.ADMIN_TRANSPORTE, label: "Transporte público", icon: Bus,  group: "Administración", perm: "admin.transporte" },
  { to: PATHS.ADMIN_CLOUDFLARE, label: "Cloudflare", icon: Cloud,         group: "Administración", perm: "admin.cloudflare" },
  { to: PATHS.PARTNERS,       label: "Partners",        icon: Megaphone,       group: "Administración", perm: "admin.partners" },
  { to: PATHS.ROADMAP,        label: "Roadmap",       icon: Rocket,          group: "Principal", perm: "menu.roadmap" },
];

const GROUPS = ["Principal", "Contenido", "Administración", "Configuración"];

function getPageTitle(pathname: string): string {
  if (pathname.startsWith(PATHS.DESTINATIONS)) return "Destinos";
  if (pathname.startsWith(PATHS.RUTAS)) return "Rutas";
  if (pathname.startsWith(PATHS.LOGISTICA)) return "Logística";
  if (pathname.startsWith(PATHS.CATALOGO)) return "Catálogo turístico";
  if (pathname.startsWith(PATHS.ADMIN_USUARIOS)) return "Usuarios";
  if (pathname.startsWith(PATHS.ADMIN_CLIENTES)) return "Clientes";
  if (pathname.startsWith(PATHS.ADMIN_VIAJES)) return "Viajes del planner";
  if (pathname.startsWith(PATHS.ADMIN_PROVEEDORES)) return "Proveedores de servicios";
  if (pathname.startsWith(PATHS.ADMIN_AGENTES)) return "Agentes";
  if (pathname.startsWith(PATHS.PARTNERS)) return "Partners";
  if (pathname.startsWith(PATHS.ORGANIZATIONS)) return "Organizaciones";
  return "Dashboard";
}

function UserAvatar({ email }: { email: string }) {
  const initials = email.split("@")[0].slice(0, 2).toUpperCase();
  return (
    <div style={{
      width: 36, height: 36, borderRadius: "50%",
      background: "#FFC928", color: "#064E3B",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: 13, fontWeight: 800, flexShrink: 0,
    }}>
      {initials}
    </div>
  );
}

export default function AdminLayout() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAppSelector(s => s.auth.user);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { hasPermission } = usePermissions();

  async function handleLogout() {
    await signOut();
    dispatch(clearUser());
    navigate(PATHS.LOGIN);
  }

  const pageTitle = getPageTitle(location.pathname);

  const SidebarContent = () => (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Logo */}
      <div style={{
        padding: "20px 20px 16px",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
        flexShrink: 0,
      }}>
        <img src="/logo.png" alt="RutaBrasil" style={{ height: 44, width: "auto", display: "block" }} />
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, overflowY: "auto", padding: "12px 12px 0" }}>
        {GROUPS.map(group => {
          const items = NAV.filter(n => n.group === group && (!n.perm || hasPermission(n.perm)));
          if (!items.length) return null;
          return (
            <div key={group} style={{ marginBottom: 8 }}>
              <div style={{
                fontSize: 10, fontWeight: 700, letterSpacing: "0.08em",
                textTransform: "uppercase", color: "rgba(255,255,255,0.35)",
                padding: "8px 12px 4px",
              }}>
                {group}
              </div>
              {items.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setSidebarOpen(false)}
                  className="rb-nav-item"
                  style={({ isActive }) => ({
                    display: "flex", alignItems: "center", gap: 10,
                    padding: "9px 12px",
                    marginBottom: 2,
                    borderRadius: 10,
                    color: isActive ? "#064E3B" : "rgba(255,255,255,0.8)",
                    background: isActive ? "#FFC928" : "transparent",
                    textDecoration: "none",
                    fontSize: 14,
                    fontWeight: isActive ? 700 : 500,
                  })}
                >
                  {({ isActive }) => (
                    <>
                      <Icon size={17} style={{ flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>{label}</span>
                      {isActive && <ChevronRight size={14} style={{ opacity: 0.5 }} />}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          );
        })}
      </nav>

      {/* User + Logout */}
      <div style={{
        padding: 12,
        borderTop: "1px solid rgba(255,255,255,0.08)",
        flexShrink: 0,
      }}>
        {user && (
          <div style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: "8px 10px", marginBottom: 8,
            borderRadius: 10, background: "rgba(255,255,255,0.06)",
          }}>
            <UserAvatar email={user.email} />
            <div style={{ overflow: "hidden" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {user.email.split("@")[0]}
              </div>
              <div style={{ fontSize: 10, color: "rgba(255,255,255,0.45)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {user.groups[0] ?? "admin"}
              </div>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="rb-nav-item"
          style={{
            width: "100%", display: "flex", alignItems: "center", gap: 10,
            padding: "9px 12px", background: "transparent",
            color: "rgba(255,255,255,0.6)", border: "none", borderRadius: 10,
            cursor: "pointer", fontSize: 14, fontWeight: 500,
            fontFamily: "inherit",
          }}
        >
          <LogOut size={16} />
          Cerrar sesión
        </button>
      </div>
    </div>
  );

  const SIDEBAR_W = 256;

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#064E3B" }}>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="rb-mobile-overlay"
          onClick={() => setSidebarOpen(false)}
          style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
            zIndex: 20, display: "none",
          }}
          // show on mobile only via CSS
        />
      )}

      {/* Sidebar — desktop */}
      <aside
        className="rb-sidebar"
        style={{
          width: SIDEBAR_W, flexShrink: 0,
          position: "fixed", inset: "0 auto 0 0",
          background: "#064E3B", zIndex: 10,
        }}
      >
        <SidebarContent />
      </aside>

      {/* Mobile sidebar — overlay */}
      <aside
        className="rb-sidebar"
        style={{
          width: SIDEBAR_W, flexShrink: 0,
          position: "fixed", inset: "0 auto 0 0",
          background: "#064E3B", zIndex: 30,
          transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
          display: "none", // shown via media query below
        }}
      />

      {/* Main area */}
      <div style={{
        flex: 1,
        marginLeft: SIDEBAR_W,
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        background: "#064E3B",
        padding: "10px 10px 10px 0",
      }}>
        {/* Inner card */}
        <div style={{
          flex: 1,
          background: "#f3f1eb",
          borderRadius: 24,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}>
          {/* TopBar */}
          <header style={{
            height: 64, flexShrink: 0,
            background: "white",
            borderBottom: "1px solid #e8e4da",
            display: "flex", alignItems: "center",
            padding: "0 28px",
            gap: 16,
          }}>
            {/* Mobile hamburger */}
            <button
              onClick={() => setSidebarOpen(v => !v)}
              style={{
                display: "none", // shown via media query
                background: "none", border: "none", cursor: "pointer",
                color: "#064E3B", padding: 4,
              }}
            >
              {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            {/* Breadcrumb */}
            <div style={{ flex: 1 }}>
              <span style={{ fontSize: 11, color: "#9a9080", fontWeight: 500, letterSpacing: "0.04em" }}>
                RUTABRASIL
              </span>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#064E3B", fontFamily: "Poppins, sans-serif", lineHeight: 1.2 }}>
                {pageTitle}
              </div>
            </div>

            {/* Right: rates ticker + notifications + user */}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <RatesTicker />
              <button style={{
                width: 36, height: 36, borderRadius: "50%",
                background: "#f3f1eb", border: "none", cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
                color: "#5a7566",
              }}>
                <Bell size={16} />
              </button>
              {user && (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <UserAvatar email={user.email} />
                  <div style={{ display: "none" }}> {/* hidden on mobile */}
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#064E3B" }}>
                      {user.email.split("@")[0]}
                    </div>
                    <div style={{ fontSize: 11, color: "#5a7566" }}>
                      {user.groups[0] ?? "ADMIN"}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </header>

          {/* Page content */}
          <main style={{ flex: 1, padding: "28px 28px 40px", overflowY: "auto" }}>
            <Outlet />
          </main>
        </div>
      </div>

      {/* Responsive overrides */}
      <style>{`
        @media (max-width: 768px) {
          aside[class="rb-sidebar"]:first-of-type { display: none !important; }
          aside[class="rb-sidebar"]:last-of-type { display: block !important; }
          div[style*="marginLeft: 256"] { margin-left: 0 !important; padding: 10px !important; }
          header button[style*="display: none"] { display: flex !important; }
          div.rb-mobile-overlay { display: block !important; }
        }
        @media (min-width: 769px) {
          aside[class="rb-sidebar"]:last-of-type { display: none !important; }
        }
      `}</style>
    </div>
  );
}
