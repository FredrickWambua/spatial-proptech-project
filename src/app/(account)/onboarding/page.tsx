import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import {
  getActiveOrganisation,
  OnboardingForm,
  requireUser,
  SignOutButton,
} from "@/modules/organisation";

export const metadata: Metadata = { title: "Create your workspace" };

export default function OnboardingPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <Onboarding />
    </Suspense>
  );
}

async function Onboarding() {
  const user = await requireUser();
  if (await getActiveOrganisation()) redirect("/workspace");
  return (
    <>
      <h1 className="text-xl font-semibold">Create your workspace</h1>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        Your organisation&apos;s workspace is private to its members. You will be its owner.
      </p>
      <OnboardingForm />
      <div className="mt-6 flex items-center justify-between gap-3 border-t pt-4 text-sm">
        <span className="min-w-0 truncate text-muted-foreground">{user.email}</span>
        <SignOutButton />
      </div>
    </>
  );
}
