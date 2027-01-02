import type { ReactNode } from "react";
import Link from "next/link";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-muted/40 px-4 py-10">
      <div className="w-full max-w-sm rounded-xl border bg-background p-6 shadow-sm">
        {children}
      </div>
      <Link href="/" className="mt-4 text-sm text-muted-foreground underline underline-offset-4">
        Back to the public map
      </Link>
    </main>
  );
}
