import "server-only";

import { createSupabaseServerClient } from "@/lib/supabaseServer";
import { requireActiveOrganisation } from "@/modules/organisation";

/** Newest first; older ones stay in the database. */
export const LEADS_SHOWN = 200;

export interface Lead {
  id: string;
  created_at: string;
  parcel_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  message: string | null;
  projects: { slug: string; name: string } | null;
}

export async function getLeads(): Promise<{ leads: Lead[]; total: number }> {
  const organisation = await requireActiveOrganisation();
  const supabase = await createSupabaseServerClient();
  const { data, error, count } = await supabase
    .from("site_pack_requests")
    .select("id, created_at, parcel_id, full_name, email, phone, message, projects(slug, name)", {
      count: "exact",
    })
    .eq("organisation_id", organisation.id)
    .order("created_at", { ascending: false })
    .limit(LEADS_SHOWN)
    .overrideTypes<Lead[], { merge: false }>();
  if (error) throw new Error(error.message);
  return { leads: data, total: count ?? data.length };
}
