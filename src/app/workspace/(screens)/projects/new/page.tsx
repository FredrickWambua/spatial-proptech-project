import type { Metadata } from "next";

import { NewProject } from "@/modules/portfolio";

export const metadata: Metadata = { title: "New project" };

export default function NewProjectPage() {
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold">New project</h1>
      <NewProject />
    </>
  );
}
