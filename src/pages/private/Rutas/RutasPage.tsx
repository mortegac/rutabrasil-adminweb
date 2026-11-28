import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { client } from "@/lib/amplify-client";
import type { Ruta } from "@/types/schema";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { PATHS } from "@/router/paths";

export default function RutasPage() {
  const navigate = useNavigate();
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchRutas() {
    setLoading(true);
    try {
      const { data } = await (client as any).models.Ruta.list();
      setRutas((data as Ruta[]) ?? []);
    } catch {
      toast.error("Error al cargar rutas");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchRutas();
  }, []);

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar esta ruta?")) return;
    try {
      await (client as any).models.Ruta.delete({ id });
      toast.success("Ruta eliminada");
      await fetchRutas();
    } catch {
      toast.error("Error al eliminar");
    }
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Rutas</h1>
        <Button onClick={() => navigate(PATHS.RUTA_NEW)}>
          <Plus size={16} className="mr-1" /> Nueva ruta
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-400">Cargando...</div>
      ) : rutas.length === 0 ? (
        <div className="text-center py-16 text-gray-400">No hay rutas aún</div>
      ) : (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {["Título", "Días", "Perfil", "Presupuesto USD", "Acciones"].map((h) => (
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
              {rutas.map((r) => (
                <tr key={r.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">{r.titulo}</td>
                  <td className="px-6 py-4 text-gray-600">{r.dias}</td>
                  <td className="px-6 py-4">
                    {r.perfil ? <Badge>{r.perfil}</Badge> : "—"}
                  </td>
                  <td className="px-6 py-4 text-gray-600">
                    {r.presupuestoBaseUSD ? `$${r.presupuestoBaseUSD}` : "—"}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <button
                        onClick={() => navigate(PATHS.RUTA_EDIT.replace(":id", r.id))}
                        className="p-1.5 rounded hover:bg-gray-100 text-gray-500 hover:text-brand"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => void handleDelete(r.id)}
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
