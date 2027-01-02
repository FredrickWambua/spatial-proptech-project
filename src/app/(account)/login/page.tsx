import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthForm } from "@/modules/organisation";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold">Sign in</h1>
      <Suspense>
        {searchParams.then(({ link }) =>
          link === "failed" ? (
            <p role="status" className="mb-4 rounded-lg bg-muted p-3 text-sm">
              We could not sign you in from that link. Links expire, and work only in the browser
              that asked for them. Try signing in. If that fails, ask for a new link.
            </p>
          ) : null,
        )}
      </Suspense>
      <AuthForm mode="login" />
      <p className="mt-4 text-sm">
        <Link href="/forgot-password" className="underline underline-offset-4">
          Forgot your password?
        </Link>
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        New here?{" "}
        <Link href="/register" className="text-foreground underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </>
  );
}
