import { useEffect, useState } from "react";
import { useAppSelector } from "../stores/hooks";
import { client } from "../lib/amplify-client";
import type { Permission } from "../types/schema";

const LIST_PERMISSIONS = `
  query ListPermissions {
    listPermissions(limit: 200, filter: { active: { eq: true } }) {
      items { id key nombre groupsJson active }
    }
  }
`;

// Caché a nivel de módulo: los permisos se cargan una sola vez por sesión.
let cache: Permission[] | null = null;
let pending: Promise<Permission[]> | null = null;

async function loadPermissions(): Promise<Permission[]> {
  if (cache) return cache;
  if (!pending) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    pending = (client as any)
      .graphql({ query: LIST_PERMISSIONS })
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .then((res: any) => {
        const items: Permission[] = res?.data?.listPermissions?.items ?? [];
        cache = items;
        return items;
      })
      .catch(() => {
        pending = null; // permitir reintento en el próximo mount
        return [] as Permission[];
      }) as Promise<Permission[]>;
  }
  return pending;
}

function groupsOf(p: Permission): string[] {
  try {
    const parsed = JSON.parse(p.groupsJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function usePermissions() {
  const user = useAppSelector((s) => s.auth.user);
  const groups = user?.groups ?? [];
  const [perms, setPerms] = useState<Permission[] | null>(cache);

  useEffect(() => {
    if (!cache) void loadPermissions().then(setPerms);
  }, []);

  const isAdmin = groups.includes("ADMIN");
  const isPartner = groups.includes("PARTNER");

  /**
   * Permiso por registro en base de datos (modelo Permission).
   * - Existe el registro: acceso si el usuario pertenece a alguno de sus grupos.
   * - No existe (o aún no carga): ADMIN siempre puede; el resto no.
   */
  function hasPermission(key: string): boolean {
    const record = perms?.find((p) => p.key === key && p.active);
    if (record) return groupsOf(record).some((g) => groups.includes(g));
    return isAdmin;
  }

  return {
    groups,
    isAdmin,
    isPartner,
    canWrite: isAdmin || isPartner,
    hasPermission,
    loaded: perms !== null,
  };
}
