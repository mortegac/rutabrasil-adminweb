import { Navigate, Outlet } from "react-router-dom";
import { useAppSelector } from "@/stores/hooks";
import { PATHS } from "./paths";

export default function PublicRoute() {
  const user = useAppSelector((s) => s.auth.user);
  if (user) return <Navigate to={PATHS.DASHBOARD} replace />;
  return <Outlet />;
}
