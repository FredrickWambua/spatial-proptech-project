import { Suspense, type ReactNode } from "react";

import { WorkspaceHeader } from "@/modules/organisation";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="h-28 border-b" />}>
        <WorkspaceHeader />
      </Suspense>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
          {children}
        </Suspense>
      </main>
    </>
  );
}
