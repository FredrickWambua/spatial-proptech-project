"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";

export function PageError({ error }: { error: Error }) {
  useEffect(() => {
    console.error("The page failed to load:", error);
  }, [error]);

  return (
    <>
      <h1 className="text-lg font-semibold">This page could not load</h1>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        This is usually temporary. Nothing was changed.
      </p>
      <Button onClick={() => window.location.reload()}>Try again</Button>
    </>
  );
}
