import "server-only";

interface Email {
  to: string[];
  subject: string;
  /** Plain text only, so nothing a visitor typed can become a link or markup of its own. */
  text: string;
}

/** Sends through Resend. Returns false if it was not sent; never throws. */
export async function sendEmail({ to, subject, text }: Email): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.warn("Email is not configured, so nothing was sent.");
    return false;
  }
  if (to.length === 0) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to, subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok)
      console.error("An email was refused:", response.status, await response.text());
    return response.ok;
  } catch (error) {
    console.error("An email could not be sent:", error);
    return false;
  }
}
