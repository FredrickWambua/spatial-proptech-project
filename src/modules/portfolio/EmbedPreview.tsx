"use client";

import { useSyncExternalStore } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

const noSubscription = () => () => {};

/** An example client web page with the map in it, and the code to copy. */
export function EmbedPreview({ slug, name }: { slug: string; name: string }) {
  // Only the browser knows the address this page was opened on.
  const origin = useSyncExternalStore(
    noSubscription,
    () => window.location.origin,
    () => "",
  );
  const code = `<iframe
  src="${origin}/embed/${slug}"
  title="${name.replaceAll("&", "&amp;").replaceAll('"', "&quot;")} plot map"
  style="width: 100%; height: 640px; border: 0"
  loading="lazy"
></iframe>`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Embed code copied");
    } catch {
      toast.error("Could not copy the code. You can select it instead.");
    }
  }

  return (
    <>
      <iframe
        src={`/embed/${slug}`}
        title={`${name} plot map`}
        className="h-[640px] w-full rounded-lg border"
      />
      <section className="mt-10">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">Embed code</h2>
          <Button variant="outline" onClick={handleCopy}>
            Copy code
          </Button>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste this into the page where the map should appear. A client map only loads on the
          websites listed for it.
        </p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-4 text-xs">{code}</pre>
      </section>
    </>
  );
}
