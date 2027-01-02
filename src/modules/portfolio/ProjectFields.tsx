import { Field } from "@/components/Field";
import { Input } from "@/components/ui/input";
import type { Project } from "./projects";

/** The details every project needs. */
export function ProjectFields({ project }: { project?: Project }) {
  return (
    <>
      <Field id="name" label="Project name">
        <Input
          id="name"
          name="name"
          required
          minLength={2}
          maxLength={120}
          defaultValue={project?.name}
        />
      </Field>
      <Field id="location" label="Location (optional)">
        <Input
          id="location"
          name="location"
          maxLength={200}
          placeholder="Tigoni, Kiambu County"
          defaultValue={project?.location_label ?? undefined}
        />
      </Field>
      <Field
        id="source"
        label="Where the plot outlines come from"
        hint="Buyers see this. For example: Masterplan by ABC Surveyors."
      >
        <Input
          id="source"
          name="source"
          required
          minLength={2}
          maxLength={300}
          aria-describedby="source-hint"
          defaultValue={project?.boundary_source}
        />
      </Field>
      <Field id="date" label="Date of those outlines">
        <Input id="date" name="date" type="date" required defaultValue={project?.boundary_date} />
      </Field>
    </>
  );
}
