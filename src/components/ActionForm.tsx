"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/actionResult";

interface ActionFormProps {
  action: (form: FormData) => Promise<ActionResult>;
  submitLabel: string;
  variant?: "default" | "outline" | "destructive" | "ghost";
  size?: "default" | "sm" | "lg";
  /** Asks this question before sending. */
  confirm?: string;
  /** Empties the fields once the change is stored. */
  clearOnSave?: boolean;
  className?: string;
  children?: ReactNode;
}

/** Runs a server action, keeps what was typed, and reports the result. */
export function ActionForm({
  action,
  submitLabel,
  variant = "default",
  size = "default",
  confirm,
  clearOnSave = false,
  className,
  children,
}: ActionFormProps) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirm && !window.confirm(confirm)) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    startTransition(async () => {
      // Empty only when the action redirected.
      const next = (await action(data)) ?? {};
      setResult(next);
      if (next.saved) toast.success(next.saved);
      if (!next.error && clearOnSave) form.reset();
    });
  }

  async function handleCopy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link. You can select it instead.");
    }
  }

  const { error, link } = result;
  return (
    <form onSubmit={handleSubmit} className={className}>
      {children}
      <Button type="submit" variant={variant} size={size} disabled={pending}>
        {pending ? "Please wait…" : submitLabel}
      </Button>
      {error && (
        <p role="alert" className="basis-full text-sm text-destructive">
          {error}
        </p>
      )}
      {link && (
        <div role="status" className="basis-full rounded-lg bg-muted p-3 text-sm">
          <label htmlFor="action-link">Copy this link now. It will not be shown again.</label>
          <div className="mt-2 flex gap-2">
            <Input id="action-link" readOnly value={link} onFocus={(e) => e.target.select()} />
            <Button type="button" variant="outline" onClick={() => handleCopy(link)}>
              Copy
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
