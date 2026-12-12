import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { client } from "../../../../lib/amplify-client";
import { Q_FOOD_VENUES, type FoodVenue } from "./foodShared";

/** Carga todos los locales paginando hasta agotar nextToken. */
export function useFoodVenues() {
  const [venues, setVenues] = useState<FoodVenue[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let all: FoodVenue[] = [];
        let nextToken: string | null = null;
        do {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const res: any = await (client as any).graphql({ query: Q_FOOD_VENUES, variables: { nextToken } });
          const page = res?.data?.listFoodVenues;
          all = [...all, ...((page?.items ?? []) as FoodVenue[])];
          nextToken = page?.nextToken ?? null;
        } while (nextToken);
        if (!cancelled) setVenues(all);
      } catch {
        if (!cancelled) toast.error("Error cargando restaurantes y bares");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return { venues, loading };
}
