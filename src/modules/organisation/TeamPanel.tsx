import { ActionForm } from "@/components/ActionForm";
import { Field, SELECT_CLASS } from "@/components/Field";
import { Input } from "@/components/ui/input";
import { TEAM_ROLES } from "./constants";
import { canManage, requireActiveOrganisation } from "./session";
import { getTeam } from "./team";
import { cancelInvitation, changeRole, invite, removeMember } from "./teamActions";

const shortDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Africa/Nairobi",
});

function RoleOptions() {
  return TEAM_ROLES.map(({ role, label }) => (
    <option key={role} value={role}>
      {label}
    </option>
  ));
}

export async function TeamPanel() {
  const organisation = await requireActiveOrganisation();
  const { members, invitations } = await getTeam();
  const manage = canManage(organisation);

  return (
    <div className="space-y-8">
      <ul className="divide-y rounded-xl border">
        {members.map(({ id, email, role, status, is_you }) => (
          <li key={id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
            <span className="min-w-0 flex-1 break-words">
              {email}
              {is_you && " (you)"}
              {status === "suspended" && " (suspended)"}
            </span>
            {manage && role !== "owner" && !is_you ? (
              <>
                <ActionForm
                  action={changeRole}
                  submitLabel="Change role"
                  variant="outline"
                  className="flex flex-wrap items-center gap-2"
                >
                  <input type="hidden" name="id" value={id} />
                  <select
                    name="role"
                    aria-label={`Role for ${email}`}
                    defaultValue={role}
                    className={SELECT_CLASS}
                  >
                    <RoleOptions />
                  </select>
                </ActionForm>
                <ActionForm
                  action={removeMember}
                  submitLabel="Remove"
                  variant="destructive"
                  confirm={`Remove ${email} from ${organisation.name}?`}
                >
                  <input type="hidden" name="id" value={id} />
                </ActionForm>
              </>
            ) : (
              <span className="text-muted-foreground capitalize">{role}</span>
            )}
          </li>
        ))}
      </ul>

      {manage && (
        <section>
          <h2 className="font-semibold">Invite someone</h2>
          <p className="mt-1 mb-3 text-sm text-muted-foreground">
            You get a link to send them yourself. It works once, for that email address only, and
            expires after 7 days.
          </p>
          <ActionForm
            action={invite}
            submitLabel="Create invitation link"
            clearOnSave
            className="flex flex-wrap items-end gap-3"
          >
            <Field id="invite-email" label="Email">
              <Input id="invite-email" name="email" type="email" required maxLength={254} />
            </Field>
            <Field id="invite-role" label="Role">
              <select id="invite-role" name="role" defaultValue="analyst" className={SELECT_CLASS}>
                <RoleOptions />
              </select>
            </Field>
          </ActionForm>
          <dl className="mt-4 space-y-1 text-xs text-muted-foreground">
            {TEAM_ROLES.map(({ role, label, can }) => (
              <div key={role} className="flex gap-1">
                <dt className="font-medium">{label}:</dt>
                <dd>{can}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {invitations.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">Open invitations</h2>
          <ul className="divide-y rounded-xl border">
            {invitations.map(({ id, email, role, expires_at }) => (
              <li key={id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                <span className="min-w-0 flex-1 break-words">
                  {email}
                  <span className="block text-xs text-muted-foreground">
                    <span className="capitalize">{role}</span>, link expires{" "}
                    {shortDate.format(new Date(expires_at))}
                  </span>
                </span>
                <ActionForm action={cancelInvitation} submitLabel="Cancel" variant="outline">
                  <input type="hidden" name="id" value={id} />
                </ActionForm>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
