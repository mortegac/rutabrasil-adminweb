import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { client } from "@/lib/amplify-client";
import type { Organization } from "@/types/schema";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { PATHS } from "@/router/paths";

export default function OrganizationsPage() {
  const navigate = useNavigate();
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchOrgs() {
    setLoading(true);
    try {
      const { data } = await (client as any).models.Organization.list();
      setOrgs((data as Organization[]) ?? []);
    } catch {
      toast.error("Error al cargar organizaciones");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchOrgs();
  }, []);

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta organización?")) return;
    try {
      await (client as any).models.Organization.delete({ id });
      toast.success("Organización eliminada");
      await fetchOrgs();
    } catch {
      toast.error("Error al eliminar");
    }
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Organizaciones</h1>
        <Button onClick={() => navigate(PATHS.ORGANIZATION_NEW)}>
          <Plus size={16} className="mr-1" /> Nueva organización
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-400">Cargando...</div>
      ) : orgs.length === 0 ? (
        <div className="text-center py-16 text-gray-400">No hay organizaciones aún</div>
      ) : (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {["Nombre", "Slug", "Descripción", "Estado", "Acciones"].map((h) => (
                  <th
                    key={h}
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {orgs.map((o) => (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">{o.name}</td>
                  <td className="px-6 py-4 text-gray-500 font-mono text-sm">{o.slug}</td>
                  <td className="px-6 py-4 text-gray-600 max-w-xs truncate">{o.description ?? "—"}</td>
                  <td className="px-6 py-4">
                    <Badge variant={o.active ? "success" : "error"}>
                      {o.active ? "Activa" : "Inactiva"}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <button
                        onClick={() => navigate(PATHS.ORGANIZATION_EDIT.replace(":id", o.id))}
                        className="p-1.5 rounded hover:bg-gray-100 text-gray-500 hover:text-brand"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => void handleDelete(o.id)}
                        className="p-1.5 rounded hover:bg-red-50 text-gray-500 hover:text-red-600"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
