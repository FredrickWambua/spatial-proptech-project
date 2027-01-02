import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { AUTH_COOKIE_OPTIONS } from "@/lib/authCookies";
import { INVITATION_COOKIE } from "@/modules/organisation/constants";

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
async function embedProxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.split("/")[2];
  // The demo is fictional, so anyone may embed it.
  const sources = slug === "demo" ? ["*"] : ["'self'", ...(await readAllowedOrigins(slug))];
  const response = NextResponse.next();
  response.headers.set("Content-Security-Policy", `frame-ancestors ${sources.join(" ")}`);
  return response;
}

/**
 * Refreshes the session, which pages cannot do, and sends people to the right page early.
 * This is a convenience, not the access check: pages, actions and RLS each verify access.
 */
async function accountProxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let response = NextResponse.next({ request });
  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookieOptions: AUTH_COOKIE_OPTIONS,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // Stops shared caches from storing a response that carries a session.
          Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
        },
      },
    });
    const { data } = await supabase.auth.getClaims();
    const { pathname } = request.nextUrl;
    const isSignInPage = ["/login", "/register", "/forgot-password"].includes(pathname);
    const invitation = pathname.startsWith("/invite/") ? pathname.split("/")[2] : null;
    // Server actions post to the page they are on and do their own redirects.
    if (request.method === "GET" && !invitation && isSignInPage === Boolean(data)) {
      const redirect = NextResponse.redirect(
        new URL(isSignInPage ? "/workspace" : "/login", request.url),
      );
      response.headers.forEach((value, name) => {
        if (!name.startsWith("x-middleware")) redirect.headers.set(name, value);
      });
      response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
      response = redirect;
    }
    // Remembered through signing in or registering, then used once.
    if (request.method === "GET" && invitation && !data) {
      response.cookies.set(INVITATION_COOKIE, invitation, {
        ...AUTH_COOKIE_OPTIONS,
        sameSite: "lax",
        maxAge: 60 * 60 * 24,
      });
    }
  }
  response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  return response;
}

export function proxy(request: NextRequest) {
  return request.nextUrl.pathname.startsWith("/embed/")
    ? embedProxy(request)
    : accountProxy(request);
}

export const config = {
  matcher: [
    "/embed/:slug",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/invite/:token",
    "/onboarding",
    "/workspace/:path*",
  ],
};
