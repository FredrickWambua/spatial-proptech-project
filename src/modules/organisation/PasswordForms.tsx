"use client";

import { useActionState } from "react";

import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestPasswordReset, setPassword } from "./actions";
import { MIN_PASSWORD_LENGTH } from "./constants";

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(requestPasswordReset, {});

  if (state.sentTo) {
    return (
      <div role="status" className="rounded-lg bg-muted p-4 text-sm">
        <p className="font-medium">Check your email</p>
        <p className="mt-1">
          If {state.sentTo} has an account, we have sent it a link. Open it in this browser to
          choose a new password.
        </p>
      </div>
    );
  }
  return (
    <form action={formAction} className="space-y-4">
      <Field id="email" label="Email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          defaultValue={state.value}
        />
      </Field>
      <FormError message={state.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, formAction, pending] = useActionState(setPassword, {});
  return (
    <form action={formAction} className="space-y-4">
      <Field
        id="password"
        label="New password"
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          aria-describedby="password-hint"
        />
      </Field>
      <FormError message={state.error} />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}

function FormError({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  ) : null;
}
