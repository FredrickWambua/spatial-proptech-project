import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "@/modules/organisation";

export const metadata: Metadata = { title: "Create an account" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Create an account</h1>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        For developers who want a private workspace. You do not need one to use the public map.
      </p>
      <AuthForm mode="register" />
      <p className="mt-4 text-sm text-muted-foreground">
        Already registered?{" "}
        <Link href="/login" className="text-foreground underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </>
  );
}
