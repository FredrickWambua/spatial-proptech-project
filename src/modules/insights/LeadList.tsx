import Link from "next/link";

import { requireActiveOrganisation } from "@/modules/organisation";
import { getLeads } from "./leads";

const received = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Nairobi",
});

export async function LeadList() {
  const { role } = await requireActiveOrganisation();
  if (role === "viewer") {
    return (
      <p className="text-sm">
        Enquiries contain personal details, so viewers cannot see them. Ask an owner or admin to
        change your role.
      </p>
    );
  }
  const { leads, total } = await getLeads();
  if (leads.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
        No enquiries yet. They appear here when a buyer asks about a plot on your public map.
      </p>
    );
  }
  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground">
        {total > leads.length ? `The newest ${leads.length} of ${total}.` : `${total} in total.`}{" "}
        These people agreed to be contacted about the plot they asked about, and nothing else.
      </p>
      <ul className="divide-y rounded-xl border text-sm">
        {leads.map(({ id, created_at, parcel_id, full_name, email, phone, message, projects }) => (
          <li key={id} className="p-4">
            <div className="flex flex-wrap justify-between gap-x-4">
              <span className="font-medium break-words">{full_name}</span>
              <time dateTime={created_at} className="text-muted-foreground">
                {received.format(new Date(created_at))}
              </time>
            </div>
            <p className="mt-0.5">
              Plot {parcel_id}
              {projects && (
                <>
                  ,{" "}
                  <Link
                    href={`/workspace/projects/${projects.slug}`}
                    className="underline underline-offset-4"
                  >
                    {projects.name}
                  </Link>
                </>
              )}
            </p>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              <a href={`mailto:${email}`} className="break-all underline underline-offset-4">
                {email}
              </a>
              {phone && (
                <a
                  href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                  className="underline underline-offset-4"
                >
                  {phone}
                </a>
              )}
            </p>
            {message && <p className="mt-2 break-words whitespace-pre-wrap">{message}</p>}
          </li>
        ))}
      </ul>
    </>
  );
}
