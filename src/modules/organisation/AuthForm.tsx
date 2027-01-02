"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { register, signIn } from "./actions";
import { MIN_PASSWORD_LENGTH } from "./constants";

const MODES = {
  login: { action: signIn, submit: "Sign in", pending: "Signing in…" },
  register: { action: register, submit: "Create account", pending: "Creating account…" },
};

export function AuthForm({ mode }: { mode: keyof typeof MODES }) {
  const { action, submit, pending: pendingLabel } = MODES[mode];
  const [state, formAction, pending] = useActionState(action, {});
  const registering = mode === "register";

  if (state.sentTo) {
    return (
      <div role="status" className="rounded-lg bg-muted p-4 text-sm">
        <p className="font-medium">Check your email</p>
        <p className="mt-1">
          If {state.sentTo} is new here, we have sent it a link. Open it in this browser to
          finish. If you already have an account, sign in instead.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          defaultValue={state.value}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={registering ? "new-password" : "current-password"}
          required
          minLength={registering ? MIN_PASSWORD_LENGTH : undefined}
          aria-describedby={registering ? "password-hint" : undefined}
        />
        {registering && (
          <p id="password-hint" className="text-xs text-muted-foreground">
            At least {MIN_PASSWORD_LENGTH} characters.
          </p>
        )}
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? pendingLabel : submit}
      </Button>
    </form>
  );
}
