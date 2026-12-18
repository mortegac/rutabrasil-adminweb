import { createBrowserRouter, Navigate } from "react-router-dom";
import { lazy, Suspense } from "react";
import AdminLayout from "@/layouts/AdminLayout";
import PrivateRoute from "./PrivateRoute";
import PublicRoute from "./PublicRoute";
import { PATHS } from "./paths";
import LogoLoader from "@/components/ui/LogoLoader";
import RouteError from "@/components/ui/RouteError";

const Login = lazy(() => import("@/pages/public/Login"));
const Dashboard = lazy(() => import("@/pages/private/Dashboard"));
const DestinationsPage = lazy(
  () => import("@/pages/private/Destinations/DestinationsPage")
);
const DestinationForm = lazy(
  () => import("@/pages/private/Destinations/DestinationForm")
);
const RutasPage = lazy(() => import("@/pages/private/Rutas/RutasPage"));
const RutaForm = lazy(() => import("@/pages/private/Rutas/RutaForm"));
const OrganizationsPage = lazy(
  () => import("@/pages/private/Organizations/OrganizationsPage")
);
const OrganizationForm = lazy(
  () => import("@/pages/private/Organizations/OrganizationForm")
);
const LogisticaPage = lazy(
  () => import("@/pages/private/Logistica/LogisticaPage")
);
const ExchangeHousesPage = lazy(() => import("@/pages/private/Catalog/ExchangeHousesPage"));
const PlacesPage = lazy(() => import("@/pages/private/Catalog/PlacesPage"));
const ActivitiesPage = lazy(
  () => import("@/pages/private/Catalog/ActivitiesPage")
);
const PricesPage = lazy(() => import("@/pages/private/Catalog/PricesPage"));
const UsersPage = lazy(() => import("@/pages/private/Admin/UsersPage"));
const ClientsPage = lazy(() => import("@/pages/private/Admin/ClientsPage"));
const TripsPage = lazy(() => import("@/pages/private/Admin/TripsPage"));
const AgentsPage = lazy(() => import("@/pages/private/Admin/AgentsPage"));
const AwsCostsPage = lazy(() => import("@/pages/private/Admin/AwsCostsPage"));
const TransportPage = lazy(() => import("@/pages/private/Admin/TransportPage"));
const CloudflarePage = lazy(() => import("@/pages/private/Admin/CloudflarePage"));
const SourcesPage = lazy(() => import("@/pages/private/Admin/SourcesPage"));
const ProvidersPage = lazy(() => import("@/pages/private/Admin/ProvidersPage"));
const RoadmapPage = lazy(() => import("@/pages/private/Roadmap/RoadmapPage"));

const PartnersPage = lazy(() => import("@/pages/private/Partners/PartnersPage"));

const Fallback = () => (
  <div className="flex items-center justify-center h-full" style={{ minHeight: 280 }}>
    <LogoLoader width={220} />
  </div>
);

export const router = createBrowserRouter([
  {
    path: "/",
    errorElement: <RouteError />,
    element: <Navigate to={PATHS.LOGIN} replace />,
  },
  {
    path: "/auth",
    errorElement: <RouteError />,
    element: <PublicRoute />,
    children: [
      {
        path: "login",
        element: (
          <Suspense fallback={<Fallback />}>
            <Login />
          </Suspense>
        ),
      },
    ],
  },
  {
    path: "/panel",
    errorElement: <RouteError />,
    element: <PrivateRoute />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          {
            index: true,
            element: (
              <Suspense fallback={<Fallback />}>
                <Dashboard />
              </Suspense>
            ),
          },
          {
            path: "destinos",
            element: (
              <Suspense fallback={<Fallback />}>
                <DestinationsPage />
              </Suspense>
            ),
          },
          {
            path: "destinos/nuevo",
            element: (
              <Suspense fallback={<Fallback />}>
                <DestinationForm />
              </Suspense>
            ),
          },
          {
            path: "destinos/:id/editar",
            element: (
              <Suspense fallback={<Fallback />}>
                <DestinationForm />
              </Suspense>
            ),
          },
          {
            path: "rutas",
            element: (
              <Suspense fallback={<Fallback />}>
                <RutasPage />
              </Suspense>
            ),
          },
          {
            path: "rutas/nueva",
            element: (
              <Suspense fallback={<Fallback />}>
                <RutaForm />
              </Suspense>
            ),
          },
          {
            path: "rutas/:id/editar",
            element: (
              <Suspense fallback={<Fallback />}>
                <RutaForm />
              </Suspense>
            ),
          },
          {
            path: "organizaciones",
            element: (
              <Suspense fallback={<Fallback />}>
                <OrganizationsPage />
              </Suspense>
            ),
          },
          {
            path: "organizaciones/nueva",
            element: (
              <Suspense fallback={<Fallback />}>
                <OrganizationForm />
              </Suspense>
            ),
          },
          {
            path: "organizaciones/:id/editar",
            element: (
              <Suspense fallback={<Fallback />}>
                <OrganizationForm />
              </Suspense>
            ),
          },
          {
            path: "logistica",
            element: (
              <Suspense fallback={<Fallback />}>
                <LogisticaPage />
              </Suspense>
            ),
          },
          {
            path: "catalogo",
            element: (
              <Suspense fallback={<Fallback />}>
                <PlacesPage />
              </Suspense>
            ),
          },
          {
            path: "catalogo/casas-de-cambio",
            element: (
              <Suspense fallback={<Fallback />}>
                <ExchangeHousesPage />
              </Suspense>
            ),
          },
          {
            path: "catalogo/:placeId/actividades",
            element: (
              <Suspense fallback={<Fallback />}>
                <ActivitiesPage />
              </Suspense>
            ),
          },
          {
            path: "catalogo/actividades/:activityId/precios",
            element: (
              <Suspense fallback={<Fallback />}>
                <PricesPage />
              </Suspense>
            ),
          },
          {
            path: "admin/usuarios",
            element: (
              <Suspense fallback={<Fallback />}>
                <UsersPage />
              </Suspense>
            ),
          },
          {
            path: "admin/clientes",
            element: (
              <Suspense fallback={<Fallback />}>
                <ClientsPage />
              </Suspense>
            ),
          },
          {
            path: "admin/viajes",
            element: (
              <Suspense fallback={<Fallback />}>
                <TripsPage />
              </Suspense>
            ),
          },
          {
            path: "admin/agentes",
            element: (
              <Suspense fallback={<Fallback />}>
                <AgentsPage />
              </Suspense>
            ),
          },
          {
            path: "admin/transporte",
            element: (
              <Suspense fallback={<Fallback />}>
                <TransportPage />
              </Suspense>
            ),
          },
          {
            path: "admin/cloudflare",
            element: (
              <Suspense fallback={<Fallback />}>
                <CloudflarePage />
              </Suspense>
            ),
          },
          {
            path: "admin/costos-aws",
            element: (
              <Suspense fallback={<Fallback />}>
                <AwsCostsPage />
              </Suspense>
            ),
          },
          {
            path: "admin/fuentes",
            element: (
              <Suspense fallback={<Fallback />}>
                <SourcesPage />
              </Suspense>
            ),
          },
          {
            path: "admin/proveedores",
            element: (
              <Suspense fallback={<Fallback />}>
                <ProvidersPage />
              </Suspense>
            ),
          },
          {
            path: "partners/:tab?",
            element: (
              <Suspense fallback={<Fallback />}>
                <PartnersPage />
              </Suspense>
            ),
          },
          {
            path: "roadmap",
            element: (
              <Suspense fallback={<Fallback />}>
                <RoadmapPage />
              </Suspense>
            ),
          },
        ],
      },
    ],
  },
]);
