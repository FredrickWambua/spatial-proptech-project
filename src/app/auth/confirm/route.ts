import { NextResponse, type NextRequest } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabaseServer";
import { afterSignIn } from "@/modules/organisation";

/**
 * Where links in confirmation and password emails land. The code works only in the browser
 * that asked for it, so nobody can sign another person into an account of their choosing.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // The client library returns this, but its types leave it out.
      const { redirectType } = data as { redirectType?: string | null };
      const path = redirectType === "recovery" ? "/reset-password" : await afterSignIn();
      return NextResponse.redirect(new URL(path, request.url));
    }
    console.error("Could not confirm the email link:", error.code, error.message);
  }
  return NextResponse.redirect(new URL("/login?link=failed", request.url));
}
