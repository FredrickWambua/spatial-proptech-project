import Link from "next/link";
import { notFound } from "next/navigation";
import { cn } from "cn";

import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/Field";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApprovalNotice, canManage, requireActiveOrganisation } from "@/modules/organisation";
import { importPlots, publishProject, saveProject, unpublishProject } from "./actions";
import { PlotTable } from "./PlotTable";
import { ProjectFields } from "./ProjectFields";
import { getProject, getProjectMap } from "./projects";

export async function ProjectDetails({ slug }: { slug: string }) {
  const organisation = await requireActiveOrganisation();
  const [project, map] = await Promise.all([getProject(slug), getProjectMap(slug)]);
  if (!project || !map) notFound();
  const manage = canManage(organisation);
  const isPublic = project.is_published && organisation.isApproved;
  const plots = map.plots.features.map(({ properties }) => properties);
  const slugField = <input type="hidden" name="slug" value={slug} />;

  return (
    <div className="space-y-10">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 text-xl font-semibold break-words">{project.name}</h1>
          <Badge variant={isPublic ? "default" : "outline"}>{isPublic ? "Public" : "Hidden"}</Badge>
        </div>
        {project.location_label && (
          <p className="mt-0.5 text-sm text-muted-foreground">{project.location_label}</p>
        )}
        {plots.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/workspace/projects/${slug}/preview`}
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              See the map
            </Link>
            {isPublic && (
              <Link
                href={`/embed/${slug}/preview`}
                className={cn(buttonVariants({ variant: "outline" }))}
              >
                Get the embed code
              </Link>
            )}
          </div>
        )}
      </div>

      <section>
        <h2 className="mb-3 font-semibold">Plots</h2>
        <PlotTable slug={slug} plots={plots} manage={manage} />
        {manage && (
          <div className="mt-5 rounded-xl border p-4">
            <h3 className="font-medium">Add or update plots</h3>
            <p className="mt-1 mb-3 text-sm text-muted-foreground">
              Upload a GeoJSON file with one polygon per plot. Each needs a <code>code</code>, and
              can have a <code>status</code> (available, reserved or sold) and a{" "}
              <code>price_kes</code>. Plots with the same code are updated, and none are deleted.
              You can draw plots at{" "}
              <a
                href="https://geojson.io"
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4"
              >
                geojson.io
              </a>
              .
            </p>
            <ActionForm
              action={importPlots}
              submitLabel="Upload plots"
              clearOnSave
              className="flex flex-wrap items-center gap-3"
            >
              {slugField}
              <Input
                name="file"
                type="file"
                accept=".geojson,.json,application/geo+json,application/json"
                required
                aria-label="GeoJSON file"
                className="w-full max-w-xs"
              />
            </ActionForm>
          </div>
        )}
      </section>

      {manage && (
        <>
          <section>
            <h2 className="font-semibold">Public map</h2>
            {!organisation.isApproved ? (
              <ApprovalNotice organisation={organisation} />
            ) : project.is_published ? (
              <>
                <p className="mt-1 mb-3 text-sm text-muted-foreground">
                  Anyone with the address can see this map and send enquiries.
                </p>
                <ActionForm
                  key="hide"
                  action={unpublishProject}
                  submitLabel="Hide the map"
                  variant="outline"
                  confirm="Hide this map? It will stop working on your website too."
                >
                  {slugField}
                </ActionForm>
              </>
            ) : plots.length === 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Add plots before you make the map public.
              </p>
            ) : (
              <ActionForm
                key="publish"
                action={publishProject}
                submitLabel="Make the map public"
                className="mt-2 space-y-3"
              >
                {slugField}
                <label className="flex max-w-xl items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="confirmed"
                    required
                    className="mt-0.5 size-4 shrink-0 accent-primary"
                  />
                  These are real plots, their details are correct, and {organisation.name} has the
                  right to publish them.
                </label>
              </ActionForm>
            )}
          </section>

          <section>
            <h2 className="mb-3 font-semibold">Project details</h2>
            <ActionForm
              action={saveProject}
              submitLabel="Save details"
              className="max-w-md space-y-4"
            >
              {slugField}
              <ProjectFields project={project} />
              {project.boundary_verified_by && (
                <p className="text-sm">
                  Outlines confirmed by {project.boundary_verified_by}. Changing the source or date
                  removes this confirmation.
                </p>
              )}
              <Field id="colour" label="Brand colour">
                <Input
                  id="colour"
                  name="colour"
                  type="color"
                  defaultValue={project.brand_color}
                  className="w-20 p-1"
                />
              </Field>
              <Field
                id="logo"
                label="Logo address (optional)"
                hint="A link to an image on your website."
              >
                <Input
                  id="logo"
                  name="logo"
                  type="url"
                  placeholder="https://"
                  aria-describedby="logo-hint"
                  defaultValue={project.logo_url ?? undefined}
                />
              </Field>
              <Field
                id="websites"
                label="Websites that may show this map"
                hint="One per line. Other websites cannot embed it."
              >
                <Textarea
                  id="websites"
                  name="websites"
                  placeholder="https://www.example.co.ke"
                  aria-describedby="websites-hint"
                  defaultValue={project.allowed_origins.join("\n")}
                />
              </Field>
            </ActionForm>
          </section>
        </>
      )}
    </div>
  );
}
