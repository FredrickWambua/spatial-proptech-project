"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { CircleCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { LeadContact } from "@/types/spatial";

type FormStatus = "idle" | "sending" | "sent" | "failed";

interface LeadFormProps {
  /** What the request is about, in words. */
  subject: string;
  title: string;
  submitLabel: string;
  /** Agreement the visitor must tick, when the request needs one. */
  consentText?: string;
  /** Shown instead of the usual confirmation. */
  sentMessage?: string;
  /** Rejects if the request was not stored. */
  onSend: (contact: LeadContact) => Promise<void>;
}

export function LeadForm({
  subject,
  title,
  submitLabel,
  consentText,
  sentMessage,
  onSend,
}: LeadFormProps) {
  const [status, setStatus] = useState<FormStatus>("idle");
  const [nameError, setNameError] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (field: string) => String(form.get(field) ?? "").trim();
    // Native validation counts spaces, so check the trimmed name.
    if (read("name").length < 2) {
      setNameError(true);
      return;
    }
    setNameError(false);
    setStatus("sending");
    try {
      await onSend({
        full_name: read("name"),
        email: read("email"),
        phone: read("phone") || null,
        message: read("message") || null,
      });
      setStatus("sent");
    } catch (error) {
      console.error("Site pack request failed:", error);
      setStatus("failed");
    }
  }

  if (status === "sent") {
    return (
      <div role="status" className="flex gap-3 rounded-lg bg-emerald-50 p-4 text-emerald-950">
        <CircleCheck aria-hidden className="size-5 shrink-0" />
        <div>
          <p className="font-medium">{sentMessage ? "Nothing was sent" : "Request received"}</p>
          <p className="mt-1">
            {sentMessage ?? `We have your details and your request for ${subject}.`}
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <h3 className="font-medium">{title}</h3>
        <p className="text-xs text-muted-foreground">
          Leave your details to ask for more information on {subject}.
        </p>
      </div>
      <Field id="lead-name" label="Full name">
        <Input
          id="lead-name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          aria-invalid={nameError}
          aria-describedby={nameError ? "lead-name-error" : undefined}
        />
        {nameError && (
          <p id="lead-name-error" role="alert" className="text-xs text-destructive">
            Enter your full name.
          </p>
        )}
      </Field>
      <Field id="lead-email" label="Email">
        <Input
          id="lead-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
        />
      </Field>
      <Field id="lead-phone" label="Phone (optional)">
        <Input
          id="lead-phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={32}
          placeholder="+254"
        />
      </Field>
      <Field id="lead-message" label="What are you planning? (optional)">
        <Textarea id="lead-message" name="message" maxLength={1000} />
      </Field>
      {consentText && (
        <label className="flex items-start gap-2 text-xs">
          <input type="checkbox" required className="mt-0.5 size-4 shrink-0 accent-primary" />
          <span>{consentText}</span>
        </label>
      )}
      {status === "failed" && (
        <p role="alert" className="text-destructive">
          Your request was not sent. Your details are still here, so please try again.
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : submitLabel}
      </Button>
    </form>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
