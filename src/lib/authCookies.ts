import type { CookieOptionsWithName } from "@supabase/ssr";

/** Only the server reads the session, so scripts on the page never can. */
export const AUTH_COOKIE_OPTIONS: CookieOptionsWithName = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
};
