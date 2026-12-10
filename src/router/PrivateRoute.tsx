import { Navigate, Outlet } from "react-router-dom";
import { useAppSelector } from "@/stores/hooks";
import { PATHS } from "./paths";
import SplashScreen from "@/components/ui/SplashScreen";

export default function PrivateRoute() {
  const { user, initialized } = useAppSelector((s) => s.auth);
  // Mientras se restaura la sesión no redirigimos: así el refresh
  // conserva la ruta actual y nunca se ve el login.
  if (!initialized) return <SplashScreen />;
  if (!user) return <Navigate to={PATHS.LOGIN} replace />;
  return <Outlet />;
}
