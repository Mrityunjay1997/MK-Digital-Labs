import { createHash } from "node:crypto";

async function syncCRM({ person, email, service, notes, reference }) {
  const { WORKER_URL, INGEST_TOKEN } = process.env;
  if (!WORKER_URL) return;
  if (!INGEST_TOKEN || INGEST_TOKEN.length < 32)
    throw Error("Set INGEST_TOKEN");
  const url = new URL("/ingest", WORKER_URL);
  if (url.protocol !== "https:") throw Error("Worker must use HTTPS");
  const r = await fetch(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(9000),
    headers: {
      Authorization: "Bearer " + INGEST_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name: person, email, service, notes, reference }),
  });
  if (!r.ok) throw Error("CRM import failed: " + r.status);
}

async function notify({ person, email, service, notes, reference }) {
  const { RESEND_API_KEY, RESEND_FROM } = process.env;
  if (!RESEND_API_KEY && !RESEND_FROM) return;
  if (!RESEND_API_KEY || !RESEND_FROM)
    throw Error("Incomplete Resend configuration");
  const message = {
    from: RESEND_FROM,
    to: ["krmrityunjay13@gmail.com"],
    subject: "MK Digital Labs | New project enquiry",
    text: [
      "New project enquiry from MK Digital Labs",
      "",
      "Name: " + person,
      "Email: " + email,
      "Service: " + service,
      "",
      "Project details",
      notes,
      "",
      "Reference: " + (reference || "Not provided"),
    ].join("\n"),
  };
  // Use a single plain mailbox only. A malformed address must not suppress the owner's alert.
  if (/^[a-z0-9.!#$%&'*+/=?^_{}~|-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email))
    message.reply_to = email;
  const key = createHash("sha256")
    .update(JSON.stringify(message))
    .digest("hex");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(9000),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + RESEND_API_KEY,
      "Idempotency-Key": "mk-enquiry/" + key,
    },
    body: JSON.stringify(message),
  });
  if (!response.ok) throw Error("Resend failed: " + response.status);
}

// Netlify verifies form events before invoking this function.
export default {
  async formSubmitted({ data }) {
    if (
      !data ||
      !["person", "email", "service", "notes"].every(
        (k) => typeof data[k] === "string",
      ) ||
      data["company-url"]
    )
      return;
    const results = await Promise.allSettled([notify(data), syncCRM(data)]);
    const failures = results.flatMap((r, i) =>
      r.status === "rejected" ? [i === 0 ? "Resend" : "CRM"] : [],
    );
    if (failures.length)
      throw Error(
        "Check verified enquiry in Netlify Forms. Failed: " +
          failures.join(", "),
      );
  },
};
