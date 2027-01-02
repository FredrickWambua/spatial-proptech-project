import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getProjectMap, SalesMap } from "@/modules/portfolio";

export const metadata: Metadata = { title: "Map preview" };

export default function MapPreviewPage({
  params,
}: PageProps<"/workspace/projects/[slug]/preview">) {
  return (
    <Suspense
      fallback={
        <p className="grid h-screen place-items-center text-sm text-muted-foreground">
          Loading map…
        </p>
      }
    >
      {params.then(({ slug }) => (
        <MapPreview slug={slug} />
      ))}
    </Suspense>
  );
}

async function MapPreview({ slug }: { slug: string }) {
  const map = await getProjectMap(slug);
  if (!map || map.plots.features.length === 0) notFound();
  return <SalesMap map={map} previewOf={`/workspace/projects/${slug}`} />;
}
