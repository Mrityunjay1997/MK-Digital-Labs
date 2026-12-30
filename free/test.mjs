import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import worker from "./worker.mjs";
import event from "./enquiries.mjs";
const { JSDOM } = createRequire(import.meta.url)("jsdom");
const build = (vars = {}) =>
  execFileSync(process.execPath, ["free/build.mjs"], {
    env: { SITE_URL: "https://studio.example", ...vars },
  });
const read = (p) => readFileSync("dist/" + p, "utf8");
function dom() {
  const w = new JSDOM(read("index.html"), {
    url: "https://studio.example/",
    runScripts: "dangerously",
    beforeParse(w) {
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
    },
  }).window;
  w.more.click();
  const tiles = w.document.querySelectorAll(".tile");
  assert.equal(tiles.length, 12);
  for (const tile of tiles) {
    tile.click();
    assert(w.example.open);
    w.example.close();
  }
  return w;
}
build();
assert(!existsSync("dist/admin.html"));
const first = dom();
assert(read("sitemap.xml").includes("https://studio.example/"));
assert(!read("index.html").includes("/api/slots"));
first.query.value = "shop";
const e = { preventDefault() {} };
await first.chatForm.onsubmit(e);
assert.match(first.answer.textContent, /1,500/);
build({
  CALENDLY_URL: "https://calendly.com/demo/call",
  WORKER_URL: "https://api.example",
});
assert(read("_redirects").includes("https://api.example/api/"));
assert(read("admin.html").includes(" won"));
const w = dom();
assert(w.document.querySelector('a[href="https://calendly.com/demo/call"]'));
w.similar.click();
const form = w.document.getElementById("request");
form.elements.person.value = "Test";
form.elements.email.value = "user@example.com";
form.elements.notes.value = "New site";
await form.onsubmit(e);
assert.match(w.errorMsg.textContent, /unavailable/);
form.insertAdjacentHTML(
  "afterbegin",
  '<input type="hidden" name="form-name" value="project">',
);
let data;
w.fetch = async (url, init) => {
  assert.equal(url, "/");
  data = Object.fromEntries(init.body);
  return { ok: true };
};
await form.onsubmit(e);
assert(w.request.hidden && data.reference && data.email === "user@example.com");
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("free/schema.sql", "utf8"));
const env = {
  ADMIN_TOKEN: "a".repeat(32),
  INGEST_TOKEN: "b".repeat(32),
  DB: {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        bind(...p) {
          return {
            first: () => stmt.get(...p),
            run: () => ({ meta: stmt.run(...p) }),
          };
        },
        all: () => ({ results: stmt.all() }),
      };
    },
  },
};
const call = (path, method = "GET", body, token = env.ADMIN_TOKEN) =>
  worker.fetch(
    new Request("https://api.example" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify(body),
    }),
    env,
    {},
  );
assert.equal((await call("/api/admin", "GET", undefined, "wrong")).status, 401);
assert.equal((await call("/ingest", "POST", data)).status, 401);
process.env.WORKER_URL = "https://api.example";
process.env.INGEST_TOKEN = env.INGEST_TOKEN;
globalThis.fetch = (url, init) => worker.fetch(new Request(url, init), env, {});
await event.formSubmitted({ data });
await event.formSubmitted({ data });
const dashboard = async () => (await (await call("/api/admin")).json()).leads;
assert.equal((await dashboard()).length, 1);
assert.equal(
  (await call("/api/admin/1", "PATCH", { stage: "Won", memo: "Confirmed" }))
    .status,
  200,
);
assert.equal((await dashboard())[0].stage, "Won");
assert.equal(
  (await call("/api/chat", "POST", { question: "Pricing" })).status,
  503,
);
env.AI = { run: async () => ({ response: "test" }) };
assert.equal(
  (await (await call("/api/chat", "POST", { question: "Pricing" })).json())
    .answer,
  "test",
);
console.log(
  "Free build, 12 demos, form capture, duplicate handling, calendar link, admin authorization, SQLite updates and AI fallback passed",
);

const studio = dom();
studio.HTMLElement.prototype.scrollIntoView = () => {};
studio.eval(read("studio.js"));
studio.expand.click();
const cards = studio.document.querySelectorAll(".case");
assert.equal(cards.length, 22);
for (const card of cards) {
  card.click();
  assert(studio.product.open);
  studio.runDemo.click();
  assert(studio.out.querySelector("button"));
  assert.doesNotMatch(studio.out.textContent, /undefined|NaN/);
  studio.out.querySelector("button").click();
  assert(studio.brief.open);
  assert(studio.document.querySelector("#request textarea").value.includes(card.querySelector(".row strong").textContent));
  studio.brief.close();
}
studio.document.querySelector("#request textarea").value="Keep my custom brief";
studio.ride.click();
studio.outlineProject.click();
assert.equal(studio.document.querySelector("#request textarea").value,"Keep my custom brief");
studio.brief.close();
studio.suite.click();
assert(studio.example.open);
assert(studio.sample.querySelector(".scope"));
studio.example.close();
console.log("22 product demos, personalised enquiries and both hero previews passed");
