import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SitePackRequest } from "@/types/spatial";

let client: SupabaseClient | null = null;

/** Returns null when the public Supabase variables are not configured. */
export function getSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  client ??= createClient(url, anonKey, { auth: { persistSession: false } });
  return client;
}

/** Throws if the request was not stored, so the UI never reports a false success. */
export async function submitSitePackRequest(request: SitePackRequest): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  // No .select(): anonymous visitors may insert leads but not read them back.
  const { error } = await supabase.from("site_pack_requests").insert<SitePackRequest>(request);
  if (error) throw new Error(error.message);
}
