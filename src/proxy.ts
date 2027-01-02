import { NextResponse, type NextRequest } from "next/server";

const ORIGIN_PATTERN = /^https:\/\/[a-z0-9.-]+(:\d{1,5})?$/;

/** Websites listed for this map. Empty if it is unpublished or the lookup fails. */
async function readAllowedOrigins(slug: string): Promise<string[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  try {
    const response = await fetch(`${url}/rest/v1/rpc/get_sales_map_origins`, {
      method: "POST",
      headers: { apikey: key, "content-type": "application/json" },
      body: JSON.stringify({ p_slug: slug }),
      signal: AbortSignal.timeout(3000),
    });
    const origins: unknown = response.ok ? await response.json() : null;
    return Array.isArray(origins)
      ? origins.filter((origin) => typeof origin === "string" && ORIGIN_PATTERN.test(origin))
      : [];
  } catch {
    return [];
  }
}

/** Lets each sales map be embedded only on its client's websites. */
export async function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.split("/")[2];
  // The demo is fictional, so anyone may embed it.
  const sources = slug === "demo" ? ["*"] : ["'self'", ...(await readAllowedOrigins(slug))];
  const response = NextResponse.next();
  response.headers.set("Content-Security-Policy", `frame-ancestors ${sources.join(" ")}`);
  return response;
}

export const config = { matcher: "/embed/:slug" };
