import type { Metadata } from "next";

import { LeadList } from "@/modules/insights";

export const metadata: Metadata = { title: "Enquiries" };

export default function LeadsPage() {
  return (
    <>
      <h1 className="mb-2 text-xl font-semibold">Enquiries</h1>
      <LeadList />
    </>
  );
}
