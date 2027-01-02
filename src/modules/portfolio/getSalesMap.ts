import { cacheLife, cacheTag } from "next/cache";

import { getSupabase } from "@/lib/supabase";
import { DEMO_SLUG, demoSalesMap } from "./demoSalesMap";
import { toSalesMapData, type SalesMapRow } from "./toSalesMapData";
import type { SalesMapData } from "./types";

/** Expire this after changing a project, so its public map follows. */
export const salesMapTag = (slug: string) => `sales-map:${slug}`;

/** Null when there is no published map. Throws if the database cannot answer. */
export async function getSalesMap(slug: string): Promise<SalesMapData | null> {
  "use cache";
  // Sales teams expect a status change to show within about a minute.
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });
  cacheTag(salesMapTag(slug));

  if (slug === DEMO_SLUG) return demoSalesMap;
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.rpc("get_sales_map", { p_slug: slug });
  if (error) throw new Error(error.message);
  return data === null ? null : toSalesMapData(data as SalesMapRow);
}
