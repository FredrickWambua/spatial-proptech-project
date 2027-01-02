import { getSupabase } from "@/lib/supabase";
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
}
