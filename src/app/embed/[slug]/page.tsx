import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getSalesMap, SalesMap } from "@/modules/portfolio";

// The client's own page should appear in search results, not this frame.
export const metadata: Metadata = {
  title: "Plot map",
  description: "Plots, availability and sourced location indicators.",
  robots: { index: false },
};

export default function EmbedPage({ params }: PageProps<"/embed/[slug]">) {
  return (
    <Suspense
      fallback={
        <p className="grid h-screen place-items-center text-sm text-muted-foreground">
          Loading map…
        </p>
      }
    >
      {params.then(({ slug }) => (
        <PublishedMap slug={slug} />
      ))}
    </Suspense>
  );
}

async function PublishedMap({ slug }: { slug: string }) {
  const map = await getSalesMap(slug);
  if (!map || map.plots.features.length === 0) notFound();
  return <SalesMap map={map} />;
}
