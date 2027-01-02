import "server-only";

import { createSupabaseServerClient } from "@/lib/supabaseServer";
import { canManage, requireActiveOrganisation, type Role } from "./session";

export interface TeamMember {
  id: string;
  email: string;
  role: Role;
  status: "active" | "suspended";
  is_you: boolean;
}

export interface OpenInvitation {
  id: string;
  email: string;
  role: Role;
  expires_at: string;
}

export interface InvitationDetails {
  organisation: string;
  email: string;
  role: Role;
}

export async function getTeam(): Promise<{ members: TeamMember[]; invitations: OpenInvitation[] }> {
  const organisation = await requireActiveOrganisation();
  const supabase = await createSupabaseServerClient();
  const [members, invitations] = await Promise.all([
    supabase.rpc("get_team", { p_organisation_id: organisation.id }),
    canManage(organisation)
      ? supabase
          .from("invitations")
          .select("id, email, role, expires_at")
          .eq("organisation_id", organisation.id)
          .is("accepted_at", null)
          .order("created_at")
      : { data: [], error: null },
  ]);
  const error = members.error ?? invitations.error;
  if (error) throw new Error(error.message);
  return {
    members: members.data as TeamMember[],
    invitations: invitations.data as OpenInvitation[],
  };
}

/** Null if the link is wrong, used or expired. */
export async function getInvitation(token: string): Promise<InvitationDetails | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_invitation", { p_token: token });
  if (error) throw new Error(error.message);
  return data as InvitationDetails | null;
}
