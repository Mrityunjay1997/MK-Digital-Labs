import { handle } from "../netlify/functions/office.mjs";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import test from "node:test";
const origin = "https://mk-digital-labs.netlify.app";
const values = new Map();
const db = {
  async getWithMetadata(k) {
    return structuredClone(values.get(k));
  },
  async setJSON(k, data, opt) {
    const prev = values.get(k);
    if (
      (opt?.onlyIfNew && prev) ||
      (opt?.onlyIfMatch && opt.onlyIfMatch !== prev?.etag)
    )
      return { modified: false };
    values.set(k, { data, etag: crypto.randomUUID() });
    return { modified: true };
  },
};
const post = (body, cookie = "", headers = {}) =>
  handle(
    new Request(origin + "/.netlify/functions/office", {
      method: "POST",
      headers: {
        origin,
        cookie,
        "content-type": "application/json",
        ...headers,
      },
      body: JSON.stringify(body),
    }),
    db,
    { RESEND_FROM: "test", RESEND_API_KEY: "test" },
  );
test("owner login, session, sync verification, edit protection and logout", async (t) => {
  let code;
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const pem = publicKey.export({ type: "spki", format: "pem" });
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.startsWith("https://api.github.com/")) return new Response(pem);
    const email = JSON.parse(opts.body);
    assert.deepEqual(email.to, ["krmrityunjay13@gmail.com"]);
    code = email.text.match(/[a-f0-9]{16}/)[0];
    return new Response();
  });
  assert.equal((await post({ action: "load" })).status, 401);
  assert.equal(
    (await post({ action: "login" }, "", { origin: "https://example.org" }))
      .status,
    403,
  );
  assert.equal((await post({ action: "login" })).status, 200);
  assert.equal((await post({ action: "login" })).status, 429);
  assert.equal(
    (await post({ action: "verify", code: "anything" })).status,
    401,
  );
  const verified = await post({ action: "verify", code });
  const session = verified.headers.get("set-cookie").split(";")[0];
  assert.equal((await post({ action: "verify", code })).status, 401);
  const row = {
    id: "123",
    company: "Test",
    title: "Demo",
    kind: "Job",
    status: "New",
    date: "2026-12-30",
  };
  const batch = {
    action: "sync",
    feed: "jobs",
    nonce: "1".repeat(64),
    time: Date.now(),
    rows: [row],
  };
  assert.equal((await post(batch)).status, 403);
  const proof = {
    "X-MK-Signature": sign(
      null,
      Buffer.from(JSON.stringify(batch)),
      privateKey,
    ).toString("base64url"),
  };
  assert.equal((await post({ ...batch, rows: [] }, "", proof)).status, 403);
  assert.equal((await post(batch, "", proof)).status, 200);
  assert.equal((await post(batch, "", proof)).status, 409);
  const enriched = {
    ...row,
    date: "2026-12-31",
    mode: "Remote",
    employment: "Full-time",
    applyUrl: "https://example.org/apply",
  };
  assert.equal(
    (await post({ ...batch, action: "import", rows: [enriched] }, session))
      .status,
    200,
  );
  const result = (await (await post({ action: "load" }, session)).json())
    .rows[0];
  assert.equal(result.date, row.date);
  assert.equal(result.mode, "Remote");
  assert.equal(result.applyUrl, enriched.applyUrl);
  assert.equal(
    (
      await post(
        { action: "save", rows: [{ ...row, applyUrl: "javascript:1" }] },
        session,
      )
    ).status,
    400,
  );
  const save = { action: "save", rows: [{ ...row, status: "Applied" }] };
  assert.equal((await post(save)).status, 401);
  assert.equal((await post(save, session)).status, 200);
  await post({ ...batch, action: "import" }, session);
  assert.equal(
    (await (await post({ action: "load" }, session)).json()).rows[0].status,
    "Applied",
  );
  assert.equal(
    (
      await post(
        { action: "save", rows: [{ ...row, url: "javascript:1" }] },
        session,
      )
    ).status,
    400,
  );
  await post({ action: "logout" }, session);
  assert.equal((await post({ action: "load" }, session)).status, 401);
});
