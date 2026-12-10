import { Navigate, Outlet } from "react-router-dom";
import { useAppSelector } from "@/stores/hooks";
import { PATHS } from "./paths";
import SplashScreen from "@/components/ui/SplashScreen";

export default function PublicRoute() {
  const { user, initialized } = useAppSelector((s) => s.auth);
  if (!initialized) return <SplashScreen />;
  if (user) return <Navigate to={PATHS.DASHBOARD} replace />;
  return <Outlet />;
}
