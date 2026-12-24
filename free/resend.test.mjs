import { test } from "node:test";
import assert from "node:assert/strict";
import handler from "./enquiries.mjs";
const data = {
  person: "Visitor",
  email: "visitor@example.com",
  service: "Online store",
  notes: "A <test> & second line\nDetails",
  reference: "one",
};
const calls = [];
process.env.RESEND_API_KEY = "test-only";
process.env.RESEND_FROM = "Studio <website@example.com>";
delete process.env.WORKER_URL;
globalThis.fetch = async (url, init) => {
  calls.push([String(url), init]);
  return new Response("{}");
};
test("Fixed owner, safe reply, complete text, stable retry key", async () => {
  await handler.formSubmitted({ data });
  await handler.formSubmitted({ data });
  const [url, init] = calls[0];
  assert.equal(url, "https://api.resend.com/emails");
  const body = JSON.parse(init.body);
  assert.deepEqual(body.to, ["krmrityunjay13@gmail.com"]);
  assert.equal(body.reply_to, data.email);
  assert(body.text.includes(data.notes));
  assert.equal(init.headers.Authorization, "Bearer test-only");
  assert.equal(
    init.headers["Idempotency-Key"],
    calls[1][1].headers["Idempotency-Key"],
  );
  await handler.formSubmitted({
    data: {
      ...data,
      reference: "two",
      email: "a@b.com\r\nCc: thief@example.com",
    },
  });
  assert(!JSON.parse(calls[2][1].body).reply_to);
  assert.notEqual(
    init.headers["Idempotency-Key"],
    calls[2][1].headers["Idempotency-Key"],
  );
});
test("Spam and unrelated events are ignored", async () => {
  const n = calls.length;
  await handler.formSubmitted({ data: { ...data, "company-url": "spam" } });
  await handler.formSubmitted({ data: {} });
  assert.equal(n, calls.length);
});
test("CRM still receives the enquiry if Resend fails and vice versa", async () => {
  process.env.WORKER_URL = "https://crm.example";
  process.env.INGEST_TOKEN = "x".repeat(32);
  for (const failed of ["Resend", "CRM"]) {
    const seen = [];
    globalThis.fetch = async (url) => {
      const provider = String(url).includes("resend.com") ? "Resend" : "CRM";
      seen.push(provider);
      return new Response("{}", { status: provider === failed ? 500 : 200 });
    };
    await assert.rejects(
      handler.formSubmitted({ data }),
      new RegExp("Failed: " + failed + "$"),
    );
    assert.equal(seen.length, 2);
  }
});

test("Netlify submission-created uses payload.data and ignores other forms", async () => {
  const {handler: deliver} = await import("../netlify/functions/submission-created.mjs");
  delete process.env.WORKER_URL;
  let sent = 0;
  globalThis.fetch = async () => { sent++; return new Response("{}"); };
  for (const form_name of ["other","project"]) {
    const body = JSON.stringify({payload:{form_name, data}});
    const response = await deliver({body});
    assert.equal(response.statusCode,form_name==="project"?200:204);
  }
  assert.equal(sent,1);
});
