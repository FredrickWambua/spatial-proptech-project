import Link from "next/link";
import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { canManage, requireActiveOrganisation } from "@/modules/organisation";
import { getProjects } from "./projects";
import { SALES_STATUSES } from "./status";
import { StatusLabel } from "./StatusLabel";

export async function ProjectList() {
  const organisation = await requireActiveOrganisation();
  const projects = await getProjects();
  const manage = canManage(organisation);

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">Projects</h1>
        {manage && (
          <Link href="/workspace/projects/new" className={cn(buttonVariants())}>
            New project
          </Link>
        )}
      </div>
      {projects.length === 0 ? (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {manage
            ? "No projects yet. Create one, then add its plots to put them on a map."
            : "No projects yet. An owner or admin can create one."}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {projects.map(({ slug, name, location_label, is_published, parcels }) => (
            <li key={slug}>
              <Link
                href={`/workspace/projects/${slug}`}
                className="block h-full rounded-xl border p-4 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0 font-medium break-words">{name}</span>
                  <Badge variant={is_published && organisation.isApproved ? "default" : "outline"}>
                    {is_published && organisation.isApproved ? "Public" : "Hidden"}
                  </Badge>
                </span>
                {location_label && (
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    {location_label}
                  </span>
                )}
                <span className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {parcels.length === 0
                    ? "No plots yet"
                    : SALES_STATUSES.map((status) => (
                        <StatusLabel
                          key={status}
                          status={status}
                          count={parcels.filter((plot) => plot.sales_status === status).length}
                        />
                      ))}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
