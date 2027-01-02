"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";

export default function MapError({ error }: { error: Error }) {
  useEffect(() => {
    console.error("The plot map failed to load:", error);
  }, [error]);

  return (
    <main className="grid h-screen place-items-center p-6 text-center">
      <div>
        <h1 className="text-lg font-semibold">The map could not load</h1>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          This is usually temporary. Please try again.
        </p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    </main>
  );
}
