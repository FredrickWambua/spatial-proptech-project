import type { Metadata } from "next";
import Link from "next/link";

import { ForgotPasswordForm } from "@/modules/organisation";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold">Reset your password</h1>
      <ForgotPasswordForm />
      <p className="mt-4 text-sm">
        <Link href="/login" className="underline underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
