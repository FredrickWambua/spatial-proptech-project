import type { Metadata } from "next";
import { Suspense } from "react";

import { InvitationPanel } from "@/modules/organisation";

export const metadata: Metadata = { title: "Invitation", robots: { index: false } };

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      {params.then(({ token }) => (
        <InvitationPanel token={token} />
      ))}
    </Suspense>
  );
}
