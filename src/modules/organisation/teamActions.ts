"use server";

import { createHash, randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { databaseError, readText, type ActionResult } from "@/lib/actionResult";
import { sendEmail } from "@/lib/email";
import { createSupabaseServerClient } from "@/lib/supabaseServer";
import { INVITATION_COOKIE, ORGANISATION_COOKIE } from "./constants";
import { getOrganisations, requireActiveOrganisation, requireUser } from "./session";

const A_YEAR_S = 60 * 60 * 24 * 365;

async function rememberOrganisation(id: string): Promise<void> {
  (await cookies()).set(ORGANISATION_COOKIE, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: A_YEAR_S,
  });
}

export async function invite(form: FormData): Promise<ActionResult> {
  const organisation = await requireActiveOrganisation();
  // Only the hash is stored, so the link exists nowhere but in this reply.
  const token = randomBytes(32).toString("base64url");
  const email = readText(form, "email");
  const role = readText(form, "role");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("create_invitation", {
    p_organisation_id: organisation.id,
    p_email: email,
    p_role: role,
    p_token_hash: createHash("sha256").update(token).digest("hex"),
  });
  if (error) return databaseError(error);
  refresh();
  const origin = (await headers()).get("origin");
  const link = `${origin}/invite/${token}`;
  // Anyone can register, so only organisations we have checked may send email through us.
  const emailed =
    organisation.isApproved &&
    (await sendEmail({
      to: [email],
      subject: `Join ${organisation.name}`,
      text: `You have been invited to join ${organisation.name} as ${role}.\n\nAccept the invitation with this email address within 7 days:\n${link}\n\nIf you were not expecting this, you can ignore it.\n`,
    }));
  return { saved: emailed ? "Invitation emailed" : "Invitation created", link };
}

export async function requestApproval(): Promise<ActionResult> {
  const organisation = await requireActiveOrganisation();
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data: isFirst, error } = await supabase.rpc("request_approval", {
    p_organisation_id: organisation.id,
  });
  if (error) return databaseError(error);
  const platformEmail = process.env.PLATFORM_EMAIL;
  if (isFirst && platformEmail) {
    await sendEmail({
      to: [platformEmail],
      subject: `Approval needed: ${organisation.name}`,
      text: `${organisation.name} wants to make its maps public.\n\nAsked by: ${user.email}\nOrganisation id: ${organisation.id}\n\nTo approve it, open the organisations table in Supabase and set is_approved to true. Then let them know.\n`,
    });
  }
  refresh();
  return { saved: "We will check your organisation" };
}

export async function cancelInvitation(form: FormData): Promise<ActionResult> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("cancel_invitation", {
    p_invitation_id: readText(form, "id"),
  });
  if (error) return databaseError(error);
  refresh();
  return { saved: "Invitation cancelled" };
}

export async function changeRole(form: FormData): Promise<ActionResult> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("change_member", {
    p_membership_id: readText(form, "id"),
    // An empty role would mean "remove", so send something the database refuses instead.
    p_role: readText(form, "role") || "none",
  });
  if (error) return databaseError(error);
  refresh();
  return { saved: "Role changed" };
}

export async function removeMember(form: FormData): Promise<ActionResult> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("change_member", {
    p_membership_id: readText(form, "id"),
    p_role: null,
  });
  if (error) return databaseError(error);
  refresh();
  return { saved: "Removed from the team" };
}

export async function acceptInvitation(form: FormData): Promise<ActionResult> {
  await requireUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("accept_invitation", {
    p_token: readText(form, "token"),
  });
  if (error) return databaseError(error);
  await rememberOrganisation(String(data));
  (await cookies()).delete(INVITATION_COOKIE);
  redirect("/workspace");
}

export async function switchOrganisation(form: FormData): Promise<ActionResult> {
  const id = readText(form, "id");
  const organisations = await getOrganisations();
  if (!organisations.some((organisation) => organisation.id === id)) {
    return { error: "You are not in that organisation" };
  }
  await rememberOrganisation(id);
  redirect("/workspace");
}
