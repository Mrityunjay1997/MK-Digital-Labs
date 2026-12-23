const { JSDOM } = require("jsdom"),
  fs = require("fs"),
  assert = require("node:assert/strict");
const setup = (path) =>
  new JSDOM(fs.readFileSync(path, "utf8"), {
    url: "https://studio.example/",
    runScripts: "dangerously",
    beforeParse(w) {
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
      w.fetch = async (u) => ({
        ok: true,
        json: async () =>
          u === "/api/slots"
            ? ["2027-01-01T10:00Z"]
            : u === "/api/admin"
              ? {
                  leads: [
                    {
                      id: 1,
                      name: "Sample",
                      stage: "New",
                      email: "test@example.com",
                      notes: "demo",
                      service: "Online store",
                    },
                  ],
                  configured: [],
                }
              : { id: 1, mode: "AI", answer: "test" },
      });
    },
  }).window;
async function test() {
  const w = setup("public/index.html");
  w.more.click();
  const cards = w.document.querySelectorAll(".tile");
  assert.equal(cards.length, 12);
  for (let i = 0; i < 12; i++) {
    cards[i].click();
    assert(w.example.open);
    if (i === 1) {
      w.add.click();
      assert(w.bag.textContent.includes("$249"));
    }
    if (i > 1) {
      w.units.value = 2;
      w.units.oninput();
      assert(w.cost.textContent.includes("$"));
      w.previewOrder.click();
      assert(w.summaryText.textContent.includes("Demo only"));
    }
    w.example.close();
  }
  w.similar.click();
  assert(w.brief.open);
  await w.loadSlots();
  w.request.elements.namedItem("meeting").selectedIndex = 1;
  await w.request.onsubmit({ preventDefault() {} });
  assert(w.receipt.textContent.includes("reserved"));
  assert(w.calendar.href.includes("VCALENDAR"));
  w.ask.click();
  await w.chatForm.onsubmit({ preventDefault() {} });
  assert(w.answer.textContent.includes("test"));
  const a = setup("admin.html");
  await a.load();
  assert(a.list.textContent.includes("Sample"));
  console.log("12 demos, dialog, chat and dashboard passed");
}
test();
