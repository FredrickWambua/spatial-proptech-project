import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { createSupabaseServerClient } from "@/lib/supabaseServer";
import { ORGANISATION_COOKIE } from "./constants";

export type Role = "owner" | "admin" | "analyst" | "viewer";

export interface CurrentUser {
  id: string;
  email: string | null;
}

export interface ActiveOrganisation {
  id: string;
  name: string;
  role: Role;
  /** We have checked it, so its maps may be public. */
  isApproved: boolean;
  approvalRequested: boolean;
}

interface MembershipRow {
  role: Role;
  organisations: {
    id: string;
    name: string;
    is_approved: boolean;
    approval_requested_at: string | null;
  };
}

/** The signed-in person, or null. The token's signature is checked, not just decoded. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;
  return { id: data.claims.sub, email: data.claims.email ?? null };
});

/**
 * Every organisation the signed-in person is an active member of, oldest membership first.
 * Throws if the database cannot answer, so an outage never looks like "no organisation".
 */
export const getOrganisations = cache(async (): Promise<ActiveOrganisation[]> => {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("memberships")
    .select("role, organisations!inner(id, name, is_approved, approval_requested_at)")
    // RLS also shows colleagues' memberships, so ask for this person's own.
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at")
    .order("id")
    .overrideTypes<MembershipRow[], { merge: false }>();
  if (error) throw new Error(error.message);
  return data.map(({ role, organisations: { id, name, is_approved, approval_requested_at } }) => ({
    id,
    name,
    role,
    isApproved: is_approved,
    approvalRequested: approval_requested_at !== null,
  }));
});

/**
 * The organisation the signed-in person is working in, or null if they have none.
 * The cookie is only a preference: it counts only if they are a member of that organisation.
 */
export const getActiveOrganisation = cache(async (): Promise<ActiveOrganisation | null> => {
  const organisations = await getOrganisations();
  const preferred = (await cookies()).get(ORGANISATION_COOKIE)?.value;
  return organisations.find(({ id }) => id === preferred) ?? organisations[0] ?? null;
});

/** For pages that need an account. */
export async function requireUser(): Promise<CurrentUser> {
  return (await getCurrentUser()) ?? redirect("/login");
}

/** For pages and actions that need an organisation. */
export async function requireActiveOrganisation(): Promise<ActiveOrganisation> {
  await requireUser();
  return (await getActiveOrganisation()) ?? redirect("/onboarding");
}

/** Decides what to show. The database enforces the same rule on every change. */
export function canManage({ role }: ActiveOrganisation): boolean {
  return role === "owner" || role === "admin";
}
