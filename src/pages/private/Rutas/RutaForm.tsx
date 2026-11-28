import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { toast } from "react-toastify";
import { client } from "@/lib/amplify-client";
import type { Ruta } from "@/types/schema";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { PATHS } from "@/router/paths";

const schema = yup.object({
  titulo: yup.string().required("Título requerido"),
  dias: yup.number().integer().positive().required("Días requerido"),
  perfil: yup
    .mixed<"EXPRESS" | "CLASICA" | "EPICA">()
    .oneOf(["EXPRESS", "CLASICA", "EPICA"])
    .optional(),
  presupuestoBaseUSD: yup.number().positive().optional(),
  descripcion: yup.string().optional(),
});

type FormData = yup.InferType<typeof schema>;

export default function RutaForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: yupResolver(schema) });

  useEffect(() => {
    if (!id) return;
    (client as any).models.Ruta.get({ id }).then(
      ({ data }: { data: Ruta | null }) => {
        if (data) {
          reset({
            titulo: data.titulo,
            dias: data.dias,
            perfil: data.perfil ?? undefined,
            presupuestoBaseUSD: data.presupuestoBaseUSD ?? undefined,
            descripcion: data.descripcion ?? undefined,
          });
        }
      }
    );
  }, [id, reset]);

  async function onSubmit(data: FormData) {
    try {
      if (isEdit && id) {
        await (client as any).models.Ruta.update({ id, ...data });
        toast.success("Ruta actualizada");
      } else {
        await (client as any).models.Ruta.create(data);
        toast.success("Ruta creada");
      }
      navigate(PATHS.RUTAS);
    } catch (err) {
      toast.error("Error al guardar");
      console.error(err);
    }
  }

  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        {isEdit ? "Editar Ruta" : "Nueva Ruta"}
      </h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 bg-white p-6 rounded-xl shadow">
        <Input label="Título" error={errors.titulo?.message} {...register("titulo")} />
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Días"
            type="number"
            error={errors.dias?.message}
            {...register("dias", { valueAsNumber: true })}
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Perfil</label>
            <select
              {...register("perfil")}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
            >
              <option value="">— Seleccionar —</option>
              {["EXPRESS", "CLASICA", "EPICA"].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
        </div>
        <Input
          label="Presupuesto base (USD)"
          type="number"
          error={errors.presupuestoBaseUSD?.message}
          {...register("presupuestoBaseUSD", { valueAsNumber: true })}
        />
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea
            {...register("descripcion")}
            rows={3}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="submit" loading={isSubmitting}>
            {isEdit ? "Actualizar" : "Crear"} Ruta
          </Button>
          <Button type="button" variant="secondary" onClick={() => navigate(PATHS.RUTAS)}>
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  );
}
