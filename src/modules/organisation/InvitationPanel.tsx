import Link from "next/link";
import { cn } from "cn";

import { ActionForm } from "@/components/ActionForm";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "./session";
import { SignOutButton } from "./SignOutButton";
import { getInvitation } from "./team";
import { acceptInvitation } from "./teamActions";

export async function InvitationPanel({ token }: { token: string }) {
  const [invitation, user] = await Promise.all([getInvitation(token), getCurrentUser()]);

  if (!invitation) {
    return (
      <>
        <h1 className="text-xl font-semibold">This invitation is not available</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          It may have expired, been cancelled or already been used. Ask for a new link.
        </p>
      </>
    );
  }

  const { organisation, email, role } = invitation;
  return (
    <>
      <h1 className="text-xl font-semibold break-words">Join {organisation}</h1>
      <p className="mt-1 mb-4 text-sm break-words text-muted-foreground">
        This invitation is for {email}, as {role === "viewer" ? "a" : "an"} {role}.
      </p>
      {!user ? (
        <div className="flex flex-col gap-2">
          <Link href="/register" className={cn(buttonVariants({ size: "lg" }))}>
            Create an account
          </Link>
          <Link href="/login" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>
            I already have an account
          </Link>
        </div>
      ) : user.email?.toLowerCase() === email.toLowerCase() ? (
        <ActionForm action={acceptInvitation} submitLabel="Accept invitation" size="lg">
          <input type="hidden" name="token" value={token} />
        </ActionForm>
      ) : (
        <div className="space-y-3 text-sm">
          <p>
            You are signed in as {user.email}. Sign out, open this link again and use {email}.
          </p>
          <SignOutButton />
        </div>
      )}
    </>
  );
}
