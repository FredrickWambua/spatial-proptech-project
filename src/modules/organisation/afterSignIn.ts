import "server-only";

import { cookies } from "next/headers";

import { INVITATION_COOKIE } from "./constants";

/** Where to send someone who has just signed in: to the invitation they opened, if any. */
export async function afterSignIn(): Promise<string> {
  const cookieStore = await cookies();
  const token = cookieStore.get(INVITATION_COOKIE)?.value;
  if (!token) return "/workspace";
  cookieStore.delete(INVITATION_COOKIE);
  return `/invite/${encodeURIComponent(token)}`;
}
