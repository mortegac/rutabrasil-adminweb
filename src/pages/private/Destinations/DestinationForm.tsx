import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { toast } from "react-toastify";
import { client } from "@/lib/amplify-client";
import type { Destination } from "@/types/schema";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { PATHS } from "@/router/paths";

const schema = yup.object({
  slug: yup.string().required("Slug requerido"),
  nombre: yup.string().required("Nombre requerido"),
  estado: yup.string().required("Estado requerido"),
  estadoSigla: yup.string().max(2, "Max 2 chars").required("Sigla requerida"),
  macroregion: yup
    .mixed<"NORTE" | "NORDESTE" | "CENTRO_OESTE" | "SUDESTE" | "SUL">()
    .oneOf(["NORTE", "NORDESTE", "CENTRO_OESTE", "SUDESTE", "SUL"])
    .optional(),
  nivelPrecios: yup
    .mixed<"BARATO" | "MEDIO" | "CARO">()
    .oneOf(["BARATO", "MEDIO", "CARO"])
    .optional(),
  diasIdeales: yup.number().integer().positive().optional(),
});

type FormData = yup.InferType<typeof schema>;

export default function DestinationForm() {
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
    (client as any).models.Destination.get({ id }).then(
      ({ data }: { data: Destination | null }) => {
        if (data) {
          reset({
            slug: data.slug,
            nombre: data.nombre,
            estado: data.estado,
            estadoSigla: data.estadoSigla,
            macroregion: data.macroregion ?? undefined,
            nivelPrecios: data.nivelPrecios ?? undefined,
            diasIdeales: data.diasIdeales ?? undefined,
          });
        }
      }
    );
  }, [id, reset]);

  async function onSubmit(data: FormData) {
    try {
      if (isEdit && id) {
        await (client as any).models.Destination.update({ id, ...data });
        toast.success("Destino actualizado");
      } else {
        await (client as any).models.Destination.create(data);
        toast.success("Destino creado");
      }
      navigate(PATHS.DESTINATIONS);
    } catch (err) {
      toast.error("Error al guardar");
      console.error(err);
    }
  }

  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        {isEdit ? "Editar Destino" : "Nuevo Destino"}
      </h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 bg-white p-6 rounded-xl shadow">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Slug" error={errors.slug?.message} {...register("slug")} />
          <Input label="Nombre" error={errors.nombre?.message} {...register("nombre")} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Estado" error={errors.estado?.message} {...register("estado")} />
          <Input label="Sigla" error={errors.estadoSigla?.message} {...register("estadoSigla")} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Macroregión</label>
            <select
              {...register("macroregion")}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
            >
              <option value="">— Seleccionar —</option>
              {["NORTE", "NORDESTE", "CENTRO_OESTE", "SUDESTE", "SUL"].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nivel Precios</label>
            <select
              {...register("nivelPrecios")}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
            >
              <option value="">— Seleccionar —</option>
              {["BARATO", "MEDIO", "CARO"].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
        </div>
        <Input
          label="Días ideales"
          type="number"
          error={errors.diasIdeales?.message}
          {...register("diasIdeales", { valueAsNumber: true })}
        />

        <div className="flex gap-3 pt-2">
          <Button type="submit" loading={isSubmitting}>
            {isEdit ? "Actualizar" : "Crear"} Destino
          </Button>
          <Button type="button" variant="secondary" onClick={() => navigate(PATHS.DESTINATIONS)}>
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  );
}
