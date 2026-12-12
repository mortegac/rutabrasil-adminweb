import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../../../lib/amplify-client";
import { LIST_AGENTS, LIST_RUNS, type Agent, type AgentRun } from "./agentsShared";

interface Page<T> { items?: (T | null)[]; nextToken?: string | null }

async function fetchAll<T>(query: string, key: string, limit: number): Promise<T[]> {
  let all: T[] = [];
  let nextToken: string | null = null;
  do {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = (await (client as any).graphql({ query, variables: { limit, nextToken } })) as { data?: Record<string, Page<T>> };
    const page: Page<T> | undefined = res.data?.[key];
    all = [...all, ...(page?.items ?? []).filter((x): x is T => x != null)];
    nextToken = page?.nextToken ?? null;
  } while (nextToken);
  return all;
}

/** Carga todos los agentes y todas las ejecuciones (paginando hasta agotar). */
export function useAgentsData() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const [a, r] = await Promise.all([
        fetchAll<Agent>(LIST_AGENTS, "listAgents", 100),
        fetchAll<AgentRun>(LIST_RUNS, "listAgentRuns", 1000),
      ]);
      setAgents(a);
      setRuns(r);
    } catch {
      toast.error("Error cargando agentes");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  return { agents, setAgents, runs, loading, reload };
}
