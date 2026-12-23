const json = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
const fail = (status) => json({ error: status }, status);
const valid = (value, max) =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max;
function authorized(request, key) {
  if (!key || key.length < 32) return false;
  const value = request.headers.get("Authorization") || "";
  const expected = "Bearer " + key;
  if (value.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++)
    diff |= value.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
const pilotReady = (e) =>
  !!(e.LP_URL && e.LP_SPACE && e.LP_EMAIL && e.LP_PASSWORD);
async function exportPilot(e, id, data) {
  let result = "check delivery";
  try {
    const base = new URL(e.LP_URL);
    if (base.protocol !== "https:") throw Error();
    const send = async (path, body, cookie) => {
      const headers = {
        "Content-Type": "application/json",
        "X-LeadPilot": "1",
      };
      if (cookie) headers.Cookie = cookie;
      const r = await fetch(new URL(path, base), {
        method: "POST",
        headers,
        redirect: "error",
        body: JSON.stringify(body),
      });
      if (!r.ok) throw Error();
      return r;
    };
    const owner = e.LP_EMAIL.toLowerCase();
    const login = await send("/api/login", {
      space: e.LP_SPACE,
      email: owner,
      password: e.LP_PASSWORD,
    });
    const cookie = login.headers
      .get("set-cookie")
      ?.match(/(?:^|,\s*)(lp=[^;,]+)/)?.[1];
    if (!cookie) throw Error();
    try {
      const lead = {
        name: data.name,
        contact: data.email,
        property: data.service,
        source: "Website",
        stage: 0,
        value: 0,
        owner,
        consent: false,
        note: "MK #" + id + " " + data.notes,
        due: new Date(Date.now() + 29.5 * 3600000).toISOString().slice(0, 16),
      };
      const sent = await send("/api/leads/0", lead, cookie);
      const { id: remote } = await sent.json();
      if (Number.isInteger(remote)) result = "sent #" + remote;
    } finally {
      await send("/api/logout", {}, cookie).catch(() => {});
    }
  } catch {
    /* Check remote state before retrying an ambiguous delivery. */
  }
  await e.DB.prepare("UPDATE leads SET pilot=? WHERE id=?")
    .bind(result, id)
    .run();
}
async function route(request, e, ctx) {
  const path = new URL(request.url).pathname,
    method = request.method;
  const admin = path === "/api/admin" || /^\/api\/admin\/\d+$/.test(path);
  if (admin && !authorized(request, e.ADMIN_TOKEN)) return fail(401);
  if (path === "/ingest" && !authorized(request, e.INGEST_TOKEN))
    return fail(401);
  if (admin && method === "GET" && path === "/api/admin") {
    const { results } = await e.DB.prepare(
      "SELECT id,created,name,email,service,notes,stage,memo,pilot FROM leads ORDER BY id DESC",
    ).all();
    return json({
      leads: results.map((row) => ({
        ...row,
        jobs: row.pilot ? { LeadPilot: row.pilot } : {},
      })),
      configured: [
        "D1",
        ...(e.AI ? ["Workers AI"] : []),
        ...(pilotReady(e) ? ["LeadPilot"] : []),
      ],
    });
  }
  if (!["PATCH", "POST"].includes(method)) return fail(404);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return fail(415);
  if (Number(request.headers.get("content-length")) > 16000) return fail(413);
  const data = await request.json().catch(() => null);
  if (!data) return fail(400);
  if (method === "POST" && path === "/ingest") {
    const { reference, name, email, service, notes } = data;
    if (
      !valid(name, 70) ||
      !valid(email, 100) ||
      !/^\S+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !valid(service, 60) ||
      !valid(notes, 900) ||
      !valid(reference, 80)
    )
      return fail(422);
    const sync = pilotReady(e);
    const row = await e.DB.prepare(
      "INSERT INTO leads(reference,name,email,service,notes,pilot) VALUES(?,?,?,?,?,?) ON CONFLICT(reference) DO NOTHING RETURNING id",
    )
      .bind(reference, name, email, service, notes, sync ? "pending" : "")
      .first();
    if (row && sync) ctx.waitUntil(exportPilot(e, row.id, data));
    return json({ created: !!row }, row ? 201 : 200);
  }
  if (admin && method === "PATCH" && path !== "/api/admin") {
    if (
      !["New", "Contacted", "Proposal", "Won", "Lost"].includes(data.stage) ||
      typeof data.memo !== "string" ||
      data.memo.length > 3000
    )
      return fail(422);
    const r = await e.DB.prepare("UPDATE leads SET stage=?,memo=? WHERE id=?")
      .bind(data.stage, data.memo, Number(path.split("/").pop()))
      .run();
    return r.meta.changes ? json({ ok: true }) : fail(404);
  }
  if (path === "/api/chat" && method === "POST") {
    if (!valid(data.question, 500)) return fail(422);
    if (!e.AI) return fail(503);
    const response = await e.AI.run(
      "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      {
        messages: [
          {
            role: "system",
            content:
              "You are MK Digital Labs sales assistant. Only discuss our studio. Business websites up to five pages from $500, stores from $1500, apps from $2000, care from $75 monthly. Use Start a project for a quote or discovery call. Never invent work, deadlines or bookings. Ask one scoping question. Under 70 words.",
          },
          { role: "user", content: data.question },
        ],
        max_tokens: 160,
      },
    );
    return response.response ? json({ answer: response.response }) : fail(503);
  }
  return fail(404);
}
export default {
  async fetch(request, env, ctx) {
    try {
      return await route(request, env, ctx);
    } catch {
      return fail(503);
    }
  },
};
