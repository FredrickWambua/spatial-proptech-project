import type { Metadata } from "next";
import { Suspense } from "react";

import { requireActiveOrganisation, requireUser, SignOutButton } from "@/modules/organisation";

export const metadata: Metadata = { title: "Workspace" };

export default function WorkspacePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <Workspace />
    </Suspense>
  );
}

async function Workspace() {
  const user = await requireUser();
  const organisation = await requireActiveOrganisation();
  return (
    <>
      <p className="text-sm text-muted-foreground">Workspace</p>
      <h1 className="text-xl font-semibold break-words">{organisation.name}</h1>
      <p className="mt-3 text-sm">
        Your workspace is ready. Projects, team members and saved assessments will appear here as
        we add them.
      </p>
      <div className="mt-6 flex items-center justify-between gap-3 border-t pt-4 text-sm">
        <div className="min-w-0 text-muted-foreground">
          <p className="truncate">{user.email}</p>
          <p className="capitalize">{organisation.role}</p>
        </div>
        <SignOutButton />
      </div>
    </>
  );
}
