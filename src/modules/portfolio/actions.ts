"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { databaseError, readText, type ActionResult } from "@/lib/actionResult";
import { createSupabaseServerClient } from "@/lib/supabaseServer";
import { requireActiveOrganisation } from "@/modules/organisation";
import { salesMapTag } from "./getSalesMap";

const MAX_FILE_BYTES = 900_000;
/** RLS hides rows people may not change, so an edit that matched nothing was refused. */
const REFUSED: ActionResult = { error: "Only owners and admins can change this." };

export async function createProject(form: FormData): Promise<ActionResult> {
  const organisation = await requireActiveOrganisation();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_project", {
    p_organisation_id: organisation.id,
    p_name: readText(form, "name"),
    p_location_label: readText(form, "location"),
    p_boundary_source: readText(form, "source"),
    p_boundary_date: readText(form, "date"),
  });
  if (error) return databaseError(error);
  redirect(`/workspace/projects/${data}`);
}

/** Updates one of the active organisation's projects. */
async function updateProject(
  slug: string,
  changes: Record<string, unknown>,
  saved: string,
): Promise<ActionResult> {
  const organisation = await requireActiveOrganisation();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .update(changes)
    .eq("organisation_id", organisation.id)
    .eq("slug", slug)
    .select("slug");
  if (error) return databaseError(error);
  if (data.length === 0) return REFUSED;
  updateTag(salesMapTag(slug));
  return { saved };
}

/** "https://www.example.co.ke/page" becomes "https://www.example.co.ke"; null if unusable. */
function toOrigin(website: string): string | null {
  const url = URL.parse(/^https?:\/\//i.test(website) ? website : `https://${website}`);
  return url?.protocol === "https:" && url.hostname.includes(".") ? url.origin : null;
}

export async function saveProject(form: FormData): Promise<ActionResult> {
  const origins: string[] = [];
  for (const website of readText(form, "websites").split(/\s+/).filter(Boolean)) {
    const origin = toOrigin(website);
    if (!origin) return { error: `"${website}" is not a secure (https) website address.` };
    if (!origins.includes(origin)) origins.push(origin);
  }
  const logo = readText(form, "logo");
  if (logo && URL.parse(logo)?.protocol !== "https:") {
    return { error: "The logo needs a full address that starts with https://" };
  }
  return updateProject(
    readText(form, "slug"),
    {
      name: readText(form, "name"),
      location_label: readText(form, "location") || null,
      brand_color: readText(form, "colour"),
      logo_url: logo || null,
      allowed_origins: origins,
      boundary_source: readText(form, "source"),
      boundary_date: readText(form, "date"),
    },
    "Project saved",
  );
}

export async function publishProject(form: FormData): Promise<ActionResult> {
  if (form.get("confirmed") !== "on") {
    return { error: "Confirm that the plots are real and that you may publish them." };
  }
  return updateProject(readText(form, "slug"), { is_published: true }, "The map is public");
}

export async function unpublishProject(form: FormData): Promise<ActionResult> {
  return updateProject(readText(form, "slug"), { is_published: false }, "The map is hidden");
}

export async function importPlots(form: FormData): Promise<ActionResult> {
  await requireActiveOrganisation();
  const slug = readText(form, "slug");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a GeoJSON file." };
  if (file.size > MAX_FILE_BYTES) return { error: "This file is too big. The limit is 900 KB." };
  let geojson: unknown;
  try {
    geojson = JSON.parse(await file.text());
  } catch {
    return { error: "This is not a GeoJSON file." };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("import_plots", {
    p_project_slug: slug,
    p_geojson: geojson,
  });
  if (error) return databaseError(error);
  updateTag(salesMapTag(slug));
  return { saved: `${data} ${data === 1 ? "plot" : "plots"} added or updated` };
}

/** The project's id, if it belongs to the active organisation. */
async function findProjectId(slug: string): Promise<string | null> {
  const organisation = await requireActiveOrganisation();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("projects")
    .select("id")
    .eq("organisation_id", organisation.id)
    .eq("slug", slug)
    .maybeSingle<{ id: string }>();
  return data?.id ?? null;
}

export async function savePlot(form: FormData): Promise<ActionResult> {
  const slug = readText(form, "slug");
  const code = readText(form, "code");
  const price = readText(form, "price").replaceAll(",", "");
  if (price && !/^[1-9]\d{0,14}$/.test(price)) {
    return { error: "Enter the price as a whole number, or leave it empty." };
  }
  const projectId = await findProjectId(slug);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("parcels")
    .update({
      sales_status: readText(form, "status"),
      price_kes: price ? Number(price) : null,
    })
    .eq("project_id", projectId)
    .eq("code", code)
    .select("code");
  if (error) return databaseError(error);
  if (data.length === 0) return REFUSED;
  updateTag(salesMapTag(slug));
  return { saved: `Plot ${code} saved` };
}

export async function deletePlot(form: FormData): Promise<ActionResult> {
  const slug = readText(form, "slug");
  const code = readText(form, "code");
  const projectId = await findProjectId(slug);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("parcels")
    .delete()
    .eq("project_id", projectId)
    .eq("code", code)
    .select("code");
  if (error) return databaseError(error);
  if (data.length === 0) return REFUSED;
  updateTag(salesMapTag(slug));
  return { saved: `Plot ${code} deleted` };
}
