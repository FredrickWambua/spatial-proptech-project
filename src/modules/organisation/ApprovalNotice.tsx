import { ActionForm } from "@/components/ActionForm";
import type { ActiveOrganisation } from "./session";
import { requestApproval } from "./teamActions";

/** For owners and admins of an organisation we have not approved yet. */
export function ApprovalNotice({ organisation }: { organisation: ActiveOrganisation }) {
  const { name, approvalRequested } = organisation;
  return (
    <div className="mt-1 max-w-xl text-sm">
      <p className="text-muted-foreground">
        {approvalRequested
          ? `We are checking ${name}. Your maps can be public once we approve it, and we will contact you by email.`
          : `We check each organisation once before its maps can be public. Your team can preview them in the meantime.`}
      </p>
      {!approvalRequested && (
        <ActionForm action={requestApproval} submitLabel="Ask for approval" className="mt-3" />
      )}
    </div>
  );
}
