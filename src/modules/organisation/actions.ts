"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/supabaseServer";
import { afterSignIn } from "./afterSignIn";
import { MIN_PASSWORD_LENGTH } from "./constants";
import { getActiveOrganisation, requireUser } from "./session";

export interface FormState {
  error?: string;
  /** Set once a confirmation email is on its way. */
  sentTo?: string;
  /** What the person typed, because React clears the form after each attempt. */
  value?: string;
}

const TRY_AGAIN = "Something went wrong on our side. Please try again.";

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: "That email and password do not match.",
  email_not_confirmed: "Confirm your email first. The link is in the message we sent you.",
  email_address_invalid: "Enter a valid email address.",
  weak_password: "Choose a stronger password.",
  same_password: "Choose a password you have not used here before.",
  user_already_exists: "You already have an account. Sign in instead.",
  over_request_rate_limit: "Too many attempts. Wait a few minutes and try again.",
  over_email_send_rate_limit: "Too many emails sent. Wait a while and try again.",
  signup_disabled: "Registration is closed at the moment.",
};

function authError({ code, message }: { code?: string; message: string }): string {
  const known = code && AUTH_ERRORS[code];
  if (!known) console.error("Authentication failed:", code, message);
  return known || TRY_AGAIN;
}

function read(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === "string" ? value : "";
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = read(form, "email").trim();
  const password = read(form, "password");
  if (!email || !password) return { error: "Enter your email and password.", value: email };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: authError(error), value: email };
  redirect(await afterSignIn());
}

export async function register(_: FormState, form: FormData): Promise<FormState> {
  const email = read(form, "email").trim();
  const password = read(form, "password");
  if (!email) return { error: "Enter your email." };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Use at least ${MIN_PASSWORD_LENGTH} characters.`, value: email };
  }
  // Next.js has checked this against the host. Supabase also has its own list of allowed links.
  const origin = (await headers()).get("origin");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/auth/confirm` },
  });
  if (error) return { error: authError(error), value: email };
  // No session means Supabase wants the email confirmed first. It answers the same way for
  // an address that is already registered, so this never reveals who has an account.
  if (!data.session) return { sentTo: email };
  redirect(await afterSignIn());
}

export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const email = read(form, "email").trim();
  if (!email) return { error: "Enter your email." };
  const origin = (await headers()).get("origin");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/confirm`,
  });
  // Supabase does not report unknown addresses, so this never reveals who has an account.
  return error ? { error: authError(error), value: email } : { sentTo: email };
}

export async function setPassword(_: FormState, form: FormData): Promise<FormState> {
  await requireUser();
  const password = read(form, "password");
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Use at least ${MIN_PASSWORD_LENGTH} characters.` };
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: authError(error) };
  // Whoever else knew the old password should not stay signed in.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/workspace");
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function createOrganisation(_: FormState, form: FormData): Promise<FormState> {
  await requireUser();
  const name = read(form, "name").trim();
  if (name.length < 2 || name.length > 120) {
    return { error: "Enter a name between 2 and 120 characters.", value: name };
  }
  if (!(await getActiveOrganisation())) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("create_organisation", { p_name: name });
    if (error) {
      console.error("Could not create the organisation:", error.message);
      return { error: TRY_AGAIN, value: name };
    }
  }
  redirect("/workspace");
}
