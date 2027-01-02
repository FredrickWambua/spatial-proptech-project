import type { Metadata } from "next";

import { ProjectDetails } from "@/modules/portfolio";

export const metadata: Metadata = { title: "Project" };

export default async function ProjectPage({ params }: PageProps<"/workspace/projects/[slug]">) {
  return <ProjectDetails slug={(await params).slug} />;
}
