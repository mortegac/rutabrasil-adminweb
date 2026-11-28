import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { toast } from "react-toastify";
import { client } from "@/lib/amplify-client";
import type { Organization } from "@/types/schema";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { PATHS } from "@/router/paths";

const schema = yup.object({
  name: yup.string().required("Nombre requerido"),
  slug: yup.string().required("Slug requerido"),
  description: yup.string().optional(),
  active: yup.boolean().required().default(true),
});

type FormData = yup.InferType<typeof schema>;

export default function OrganizationForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: yupResolver(schema),
    defaultValues: { active: true },
  });

  useEffect(() => {
    if (!id) return;
    (client as any).models.Organization.get({ id }).then(
      ({ data }: { data: Organization | null }) => {
        if (data) {
          reset({
            name: data.name,
            slug: data.slug,
            description: data.description ?? undefined,
            active: data.active,
          });
        }
      }
    );
  }, [id, reset]);

  async function onSubmit(data: FormData) {
    try {
      if (isEdit && id) {
        await (client as any).models.Organization.update({ id, ...data });
        toast.success("Organización actualizada");
      } else {
        await (client as any).models.Organization.create(data);
        toast.success("Organización creada");
      }
      navigate(PATHS.ORGANIZATIONS);
    } catch (err) {
      toast.error("Error al guardar");
      console.error(err);
    }
  }

  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        {isEdit ? "Editar Organización" : "Nueva Organización"}
      </h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 bg-white p-6 rounded-xl shadow">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Nombre" error={errors.name?.message} {...register("name")} />
          <Input label="Slug" error={errors.slug?.message} {...register("slug")} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea
            {...register("description")}
            rows={3}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>
        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            id="active"
            {...register("active")}
            className="h-4 w-4 rounded border-gray-300 text-brand focus:ring-brand"
          />
          <label htmlFor="active" className="text-sm font-medium text-gray-700">
            Organización activa
          </label>
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="submit" loading={isSubmitting}>
            {isEdit ? "Actualizar" : "Crear"} Organización
          </Button>
          <Button type="button" variant="secondary" onClick={() => navigate(PATHS.ORGANIZATIONS)}>
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  );
}
