import { ActionForm } from "@/components/ActionForm";
import { SELECT_CLASS } from "@/components/Field";
import { getOrganisations, requireActiveOrganisation, requireUser } from "./session";
import { SignOutButton } from "./SignOutButton";
import { switchOrganisation } from "./teamActions";
import { WorkspaceNav } from "./WorkspaceNav";

export async function WorkspaceHeader() {
  const user = await requireUser();
  const active = await requireActiveOrganisation();
  const organisations = await getOrganisations();

  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{active.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {user.email}, <span className="capitalize">{active.role}</span>
          </p>
        </div>
        {organisations.length > 1 && (
          <ActionForm
            key={active.id}
            action={switchOrganisation}
            submitLabel="Switch"
            variant="outline"
            className="flex items-center gap-2"
          >
            <select
              name="id"
              aria-label="Organisation"
              defaultValue={active.id}
              className={`${SELECT_CLASS} max-w-40`}
            >
              {organisations.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </ActionForm>
        )}
        <SignOutButton />
        <WorkspaceNav />
      </div>
    </header>
  );
}
