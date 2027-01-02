import { NextResponse, type NextRequest } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabaseServer";

/**
 * Where the link in the confirmation email lands. The code works only in the browser that
 * registered, so nobody can sign another person into an account of their choosing.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/workspace", request.url));
    console.error("Could not confirm the email link:", error.code, error.message);
  }
  return NextResponse.redirect(new URL("/login?link=failed", request.url));
}
