import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Bypasses RLS. Use it only for work no signed-in person can do, check the organisation
 * yourself, and never pass what it returns to the browser. Null when not configured.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) return null;
  return createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
