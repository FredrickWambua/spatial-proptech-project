import type { Metadata } from "next";

import { ProjectList } from "@/modules/portfolio";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage() {
  return <ProjectList />;
}
