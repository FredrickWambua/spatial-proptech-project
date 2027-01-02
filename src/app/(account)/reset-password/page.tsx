import type { Metadata } from "next";
import { Suspense } from "react";

import { NewPasswordForm, requireUser } from "@/modules/organisation";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <ResetPassword />
    </Suspense>
  );
}

async function ResetPassword() {
  const user = await requireUser();
  return (
    <>
      <h1 className="text-xl font-semibold">Choose a new password</h1>
      <p className="mt-1 mb-4 text-sm break-words text-muted-foreground">
        For {user.email}. Other devices will be signed out.
      </p>
      <NewPasswordForm />
    </>
  );
}
