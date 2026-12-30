import { getStore } from "@netlify/blobs";
import { createHash, randomBytes, verify } from "node:crypto";

const origin = "https://mk-digital-labs.netlify.app";
const hash = (s) => createHash("sha256").update(s).digest("hex");
const random = () => randomBytes(32).toString("hex");
const cookie = "__Host-mk-office";
const reply = (body, status = 200, token = "") =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      ...(token
        ? {
            "Set-Cookie":
              cookie +
              "=" +
              token +
              "; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
              (token === "clear" ? 0 : 14400),
          }
        : {}),
    },
  });
const fail = (message, status = 400) => reply({ error: message }, status);
const read = (store, key) => store.getWithMetadata(key, { type: "json" });
const save = async (store, key, value, old) =>
  (
    await store.setJSON(
      key,
      value,
      old ? { onlyIfMatch: old.etag } : { onlyIfNew: true },
    )
  ).modified;
const fields = [
  "id",
  "kind",
  "company",
  "title",
  "date",
  "source",
  "status",
  "url",
  "notes",
  "quote",
  "delivery",
  "email",
  "gmail",
  "employment",
  "mode",
  "location",
  "eligibility",
  "posted",
  "deadline",
  "requirements",
  "applyUrl",
];
function normalize(row) {
  const r = Object.fromEntries(
    fields.map((k) => [
      k,
      String(row?.[k] ?? "")
        .trim()
        .slice(0, k === "notes" ? 2000 : 500),
    ]),
  );
  if (
    !["Lead", "Mail", "LinkedIn", "Job"].includes(r.kind) ||
    !r.id ||
    !r.title ||
    !r.company ||
    !r.status ||
    !/^\d{4}-\d\d-\d\d$/.test(r.date) ||
    !Number.isFinite(Date.parse(r.date))
  )
    return null;
  if (r.url && !/^https:\/\/[^\s]+$/i.test(r.url)) return null;
  if (r.applyUrl && !/^https:\/\/[^\s]+$/i.test(r.applyUrl)) return null;
  if (r.gmail && !/^[a-f0-9]{8,32}$/.test(r.gmail)) return null;
  return r;
}
async function merge(db, batch) {
  if (
    !["clients", "jobs", "manual"].includes(batch.feed) ||
    !Array.isArray(batch.rows) ||
    batch.rows.length > 500
  )
    return fail("Invalid report");
  const rows = batch.rows.map(normalize);
  if (rows.some((r) => !r)) return fail("Check record fields and HTTPS links");
  for (let i = 0; i < 4; i++) {
    const prev = await read(db, "records");
    const data = prev?.data ?? { rows: [], sync: {} };
    const all = new Map(data.rows.map((r) => [r.id, r]));
    for (const r of rows) {
      const old = all.get(r.id);
      if (old?.manual && batch.feed !== "manual") continue;
      all.set(r.id, {
        ...r,
        date: batch.feed !== "manual" && old ? old.date : r.date,
        manual: batch.feed === "manual",
      });
    }
    data.rows = [...all.values()];
    data.sync[batch.feed] = new Date().toISOString();
    if (await save(db, "records", data, prev))
      return reply({ ok: true, count: rows.length, stored: data.rows.length });
  }
  return fail("Concurrent change. Retry.", 409);
}
// Only a newly generated public key is registered for each feed.
// Private reports go directly to this production endpoint over HTTPS.
async function sync(db, raw, b, request) {
  if (
    !["clients", "jobs"].includes(b.feed) ||
    !/^[a-f0-9]{64}$/.test(b.nonce) ||
    !Number.isFinite(b.time) ||
    Math.abs(Date.now() - b.time) > 3600000
  )
    return fail("Invalid batch", 403);
  const sig = request.headers.get("X-MK-Signature") || "";
  if (!/^[a-zA-Z0-9_-]{86}$/.test(sig)) return fail("Invalid signature", 403);
  const res = await fetch(
    "https://api.github.com/repos/Mrityunjay1997/MK-Digital-Labs/contents/" +
      b.feed +
      ".pem?ref=report-proofs",
    {
      headers: {
        Accept: "application/vnd.github.raw+json",
        "User-Agent": "MK-Reports",
      },
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    },
  );
  if (
    !res.ok ||
    !verify(
      null,
      Buffer.from(raw),
      await res.text(),
      Buffer.from(sig, "base64url"),
    )
  )
    return fail("Report signature rejected", 403);
  const key = "latest-" + b.feed,
    prev = await read(db, key);
  if (
    (prev?.data.time ?? 0) >= b.time ||
    !(await save(db, key, { time: b.time }, prev))
  )
    return fail("Already processed", 409);
  return merge(db, b);
}
export async function handle(req, db, env) {
  if (
    req.method !== "POST" ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return fail("POST JSON only", 405);
  if (new URL(req.url).origin !== origin) return fail("Production only", 403);
  if (Number(req.headers.get("content-length")) > 1200000)
    return fail("Report too large", 413);
  const raw = await req.text();
  if (raw.length > 1200000) return fail("Report too large", 413);
  let b;
  try {
    b = JSON.parse(raw);
  } catch {
    return fail("Invalid JSON");
  }
  if (b?.action === "sync") return sync(db, raw, b, req);
  if (req.headers.get("origin") !== origin) return fail("Invalid origin", 403);
  const now = Date.now();
  if (b?.action === "login") {
    if (!env.RESEND_API_KEY || !env.RESEND_FROM)
      return fail("Owner email is not configured.", 503);
    const prev = await read(db, "challenge");
    const times = (prev?.data.times || []).filter((t) => now - t < 3600000);
    if (times.length >= 8 || now - times.at(-1) < 60000)
      return fail("Please wait before requesting another code.", 429);
    const code = randomBytes(8).toString("hex");
    const challenge = {
      times: [...times, now],
      expires: now + 600000,
      digest: hash(code),
    };
    if (!(await save(db, "challenge", challenge, prev)))
      return fail("Please retry in a minute.", 429);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.RESEND_FROM,
        to: ["krmrityunjay13@gmail.com"],
        subject: "MK Digital Labs admin sign-in",
        text:
          "Your one-time code is " +
          code +
          ". It expires in 10 minutes. Enter only at " +
          origin +
          "/admin. If you did not request this, ignore this email.",
      }),
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    return res.ok
      ? reply({ ok: true })
      : fail("Could not deliver code. Check Resend.", 502);
  }
  if (b?.action === "verify") {
    const c = await read(db, "challenge");
    if (
      !c ||
      !(c.data.expires > now) ||
      hash(String(b.code).trim().toLowerCase()) !== c.data.digest ||
      !(await save(db, "challenge", { times: c.data.times }, c))
    )
      return fail("Invalid or expired code.", 401);
    const token = random();
    await db.setJSON("session", {
      digest: hash(token),
      expires: now + 14400000,
    });
    return reply({ ok: true }, 200, token);
  }
  const token = req.headers
    .get("cookie")
    ?.split(/; */)
    .find((x) => x.startsWith(cookie + "="))
    ?.split("=")[1];
  const session = token && (await read(db, "session"));
  if (
    !session ||
    session.data.expires <= now ||
    session.data.digest !== hash(token)
  )
    return fail("Sign in to continue.", 401);
  if (b?.action === "logout") {
    await save(db, "session", { expires: 0 }, session);
    return reply({ ok: true }, 200, "clear");
  }
  if (b?.action === "load")
    return reply((await read(db, "records"))?.data ?? { rows: [], sync: {} });
  if (b?.action === "save") return merge(db, { feed: "manual", rows: b.rows });
  if (b?.action === "import" && ["clients", "jobs"].includes(b.feed))
    return merge(db, b);
  return fail("Unknown request");
}
export default async (req) => {
  try {
    return await handle(
      req,
      getStore({ name: "mk-office", consistency: "strong" }),
      process.env,
    );
  } catch {
    return fail("Report service unavailable. Please retry.", 503);
  }
};
