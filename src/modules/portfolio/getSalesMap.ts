import { cacheLife } from "next/cache";
import type { Polygon } from "geojson";

import { getSupabase } from "@/lib/supabase";
import { DEMO_SLUG, demoSalesMap } from "./demoSalesMap";
import type { Plot, SalesMapData } from "./types";

type SalesMapRow = Omit<SalesMapData, "demo" | "plots"> & {
  plots: (Omit<Plot, "id"> & { geometry: Polygon })[];
};

/** Null when there is no published map. Throws if the database cannot answer. */
export async function getSalesMap(slug: string): Promise<SalesMapData | null> {
  "use cache";
  // Sales teams expect a status change to show within about a minute.
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });

  if (slug === DEMO_SLUG) return demoSalesMap;
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.rpc("get_sales_map", { p_slug: slug });
  if (error) throw new Error(error.message);
  if (data === null) return null;

  const { plots, ...map } = data as SalesMapRow;
  return {
    ...map,
    demo: false,
    plots: {
      type: "FeatureCollection",
      features: plots.map(({ geometry, ...plot }) => ({
        type: "Feature",
        geometry,
        properties: { id: plot.code, ...plot },
      })),
    },
  };
}
