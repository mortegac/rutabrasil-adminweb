import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../lib/amplify-client";
import type { IsoRange } from "../lib/dateRange";

const PAGE_SIZE = 1000;

function buildQuery(fields: string): string {
  return `
  query TripsInRange($from: String!, $to: String!, $nextToken: String) {
    tripsBySource(
      source: "planner-web"
      createdAt: { between: [$from, $to] }
      sortDirection: DESC
      limit: ${PAGE_SIZE}
      nextToken: $nextToken
    ) {
      items { ${fields} }
      nextToken
    }
  }
`;
}

interface TripsPage<T> {
  data?: { tripsBySource?: { items?: T[]; nextToken?: string | null } };
}

/**
 * Carga PlannerTrip por rango de createdAt con el GSI tripsBySource
 * (source = "planner-web", DESC) y pagina con nextToken hasta agotar.
 * Con range = null (rango inválido) no consulta.
 */
export function useTripsInRange<T>(fields: string, range: IsoRange | null, errorMessage: string) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const from = range?.from;
  const to = range?.to;

  useEffect(() => {
    if (!from || !to) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const query = buildQuery(fields);
        let all: T[] = [];
        let nextToken: string | null = null;
        do {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const res = (await (client as any).graphql({ query, variables: { from, to, nextToken } })) as TripsPage<T>;
          const page = res.data?.tripsBySource;
          all = [...all, ...(page?.items ?? [])];
          nextToken = page?.nextToken ?? null;
        } while (nextToken && !cancelled);
        if (!cancelled) setItems(all);
      } catch {
        if (!cancelled) toast.error(errorMessage);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [fields, from, to, errorMessage]);

  // Con rango inválido no se muestran datos previos.
  return { items: range ? items : [], setItems, loading };
}
