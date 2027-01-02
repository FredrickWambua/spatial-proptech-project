import type { Metadata } from "next";

import { TeamPanel } from "@/modules/organisation";

export const metadata: Metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold">Team</h1>
      <TeamPanel />
    </>
  );
}
