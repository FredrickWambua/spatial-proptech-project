import type { Role } from "./session";

export const MIN_PASSWORD_LENGTH = 8;

export const ORGANISATION_COOKIE = "active_organisation";
/** Set by the proxy when someone opens an invitation, so it survives signing in. */
export const INVITATION_COOKIE = "pending_invitation";

/** Roles that can be given to someone. Ownership cannot. */
export const TEAM_ROLES: { role: Exclude<Role, "owner">; label: string; can: string }[] = [
  { role: "admin", label: "Admin", can: "Edits projects, plots and the team" },
  { role: "analyst", label: "Analyst", can: "Sees projects and enquiries" },
  { role: "viewer", label: "Viewer", can: "Sees projects only" },
];
