import "server-only";

import { io } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";

import { createSupabaseServerClient } from "@/lib/supabaseServer";

export type Role = "owner" | "admin" | "analyst" | "viewer";

export interface CurrentUser {
  id: string;
  email: string | null;
}

export interface ActiveOrganisation {
  id: string;
  name: string;
  role: Role;
}

/** The signed-in person, or null. The token's signature is checked, not just decoded. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Checking the token's expiry reads the clock, which must not happen while prerendering.
  await io();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;
  return { id: data.claims.sub, email: data.claims.email ?? null };
});

/**
 * The organisation the signed-in person is working in, or null if they have none.
 * Nothing sent by the browser chooses it. Someone in several organisations gets the one
 * they joined first, until there is a way to switch.
 * Throws if the database cannot answer, so an outage never looks like "no organisation".
 */
export const getActiveOrganisation = cache(async (): Promise<ActiveOrganisation | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("memberships")
    .select("role, organisations!inner(id, name)")
    // RLS also shows colleagues' memberships, so ask for this person's own.
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at")
    .order("id")
    .limit(1)
    .maybeSingle<{ role: Role; organisations: { id: string; name: string } }>();
  if (error) throw new Error(error.message);
  return data && { ...data.organisations, role: data.role };
});

/** For pages that need an account. */
export async function requireUser(): Promise<CurrentUser> {
  return (await getCurrentUser()) ?? redirect("/login");
}

/** For pages that need an organisation. */
export async function requireActiveOrganisation(): Promise<ActiveOrganisation> {
  await requireUser();
  return (await getActiveOrganisation()) ?? redirect("/onboarding");
}
