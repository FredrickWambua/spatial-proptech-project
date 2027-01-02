/** What a server action tells the form that called it. */
export interface ActionResult {
  error?: string;
  /** Shown briefly once the change is stored. */
  saved?: string;
  /** A link for the person to copy. It cannot be shown again. */
  link?: string;
}

/** Code for messages that our database functions write for people to read. */
const READABLE = "P0001";
const CHECK_VIOLATION = "23514";

export function databaseError(error: { code: string; message: string }): ActionResult {
  if (error.code === READABLE) return { error: error.message };
  console.error("A change was not saved:", error.code, error.message);
  return {
    error:
      error.code === CHECK_VIOLATION
        ? "Some of these details are not valid. Check them and try again."
        : "Something went wrong on our side. Nothing was changed. Please try again.",
  };
}

/** Trimmed text from a form, or an empty string. */
export function readText(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === "string" ? value.trim() : "";
}
