import { ActionForm } from "@/components/ActionForm";
import { canManage, requireActiveOrganisation } from "@/modules/organisation";
import { createProject } from "./actions";
import { ProjectFields } from "./ProjectFields";

export async function NewProject() {
  if (!canManage(await requireActiveOrganisation())) {
    return <p className="text-sm">Only owners and admins can create projects.</p>;
  }
  return (
    <ActionForm action={createProject} submitLabel="Create project" className="max-w-md space-y-4">
      <ProjectFields />
    </ActionForm>
  );
}
