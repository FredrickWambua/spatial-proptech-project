"use server";

import { headers } from "next/headers";
import { after } from "next/server";

import { sendEmail } from "@/lib/email";
import { getSupabase } from "@/lib/supabase";
import { createSupabaseAdminClient } from "@/lib/supabaseAdmin";
import type { LeadContact } from "@/types/spatial";

/** The database works out which organisation owns the lead. Throws if it was not stored. */
export async function submitSalesLead(
  slug: string,
  plotCode: string,
  consentText: string,
  { full_name, email, phone, message }: LeadContact,
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.rpc("submit_sales_lead", {
    p_slug: slug,
    p_plot_code: plotCode,
    p_full_name: full_name,
    p_email: email,
    p_phone: phone,
    p_message: message,
    p_consent_text: consentText,
  });
  if (error) throw new Error(error.message);

  const origin = (await headers()).get("origin");
  // The buyer does not wait for the alert, and a failed alert never looks like a lost enquiry.
  after(() => alertTeam(slug, plotCode, origin));
}

/** Leaves out the buyer's details: they stay in the workspace, where access is controlled. */
async function alertTeam(slug: string, plotCode: string, origin: string | null): Promise<void> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    console.warn("SUPABASE_SECRET_KEY is not set, so no enquiry alert was sent.");
    return;
  }
  const { data, error } = await supabase.rpc("get_lead_alert", { p_slug: slug });
  if (error) {
    console.error("Could not look up who to alert:", error.message);
    return;
  }
  if (!data) return;
  const { project, emails } = data as { project: string; emails: string[] };
  await sendEmail({
    to: emails,
    subject: `New enquiry: plot ${plotCode}, ${project}`,
    text: `Someone has asked about plot ${plotCode} at ${project}.\n\nSee their details and reply:\n${origin}/workspace/leads\n`,
  });
}
