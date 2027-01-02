import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EmbedPreview, getSalesMap } from "@/modules/portfolio";

export const metadata: Metadata = {
  title: "Embed preview",
  description: "How a plot map looks on a client's website.",
  robots: { index: false },
};

export default function PreviewPage({ params }: PageProps<"/embed/[slug]/preview">) {
  return (
    <Suspense>
      {params.then(({ slug }) => (
        <Preview slug={slug} />
      ))}
    </Suspense>
  );
}

async function Preview({ slug }: { slug: string }) {
  const map = await getSalesMap(slug);
  if (!map) notFound();
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <p className="text-sm text-muted-foreground">Preview of a client website</p>
      <h1 className="mt-1 text-3xl font-semibold">{map.name}</h1>
      <p className="mt-2 mb-6 max-w-2xl">
        {map.demo
          ? "This development is fictional. It shows how your plots, availability and enquiries could appear on your own website."
          : `Explore the plots at ${map.name}, check availability and send an enquiry.`}
      </p>
      <EmbedPreview slug={map.slug} name={map.name} />
    </main>
  );
}
