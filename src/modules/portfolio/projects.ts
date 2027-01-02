import "server-only";

import { createSupabaseServerClient } from "@/lib/supabaseServer";
import { requireActiveOrganisation } from "@/modules/organisation";
import { toSalesMapData, type SalesMapRow } from "./toSalesMapData";
import type { SalesMapData, SalesStatus } from "./types";

export interface ProjectSummary {
  slug: string;
  name: string;
  location_label: string | null;
  is_published: boolean;
  parcels: { sales_status: SalesStatus }[];
}

export interface Project {
  slug: string;
  name: string;
  location_label: string | null;
  brand_color: string;
  logo_url: string | null;
  allowed_origins: string[];
  boundary_source: string;
  boundary_date: string;
  boundary_verified_by: string | null;
  is_published: boolean;
}

export async function getProjects(): Promise<ProjectSummary[]> {
  const organisation = await requireActiveOrganisation();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .select("slug, name, location_label, is_published, parcels(sales_status)")
    .eq("organisation_id", organisation.id)
    .order("created_at", { ascending: false })
    .overrideTypes<ProjectSummary[], { merge: false }>();
  if (error) throw new Error(error.message);
  return data;
}

/** Null if the active organisation has no such project. */
export async function getProject(slug: string): Promise<Project | null> {
  const organisation = await requireActiveOrganisation();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .select(
      "slug, name, location_label, brand_color, logo_url, allowed_origins, boundary_source, boundary_date, boundary_verified_by, is_published",
    )
    .eq("organisation_id", organisation.id)
    .eq("slug", slug)
    .maybeSingle<Project>();
  if (error) throw new Error(error.message);
  return data;
}

/** A project's map for its own team, published or not. */
export async function getProjectMap(slug: string): Promise<SalesMapData | null> {
  await requireActiveOrganisation();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_project_map", { p_slug: slug });
  if (error) throw new Error(error.message);
  return data === null ? null : toSalesMapData(data as SalesMapRow);
}
