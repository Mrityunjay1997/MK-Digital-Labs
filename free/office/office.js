const $ = (x) => document.getElementById(x);
const el = (tag, text = "", cls = "") => {
  let n = document.createElement(tag);
  n.textContent = text;
  n.className = cls;
  return n;
};
const tabs = {
  All: "Overview",
  Lead: "Freelance projects",
  Mail: "Sent emails",
  LinkedIn: "LinkedIn jobs",
  Job: "Other jobs",
};
let tab = "All",
  data = [],
  filtered = [],
  page = 0,
  current = null,
  timer;
function lock() {
  clearTimeout(timer);
  data = [];
  filtered = [];
  current = null;
  $("editor").close();
  for (let k of [
    "records",
    "cards",
    "fields",
    "chart",
    "links",
    "status",
    "feeds",
    "count",
  ])
    $(k).replaceChildren();
  $("search").value = "";
  $("workspace").hidden = true;
  $("login").hidden = false;
  $("code").value = "";
  $("exit").hidden = true;
}
async function api(action, body = {}) {
  const res = await fetch("/.netlify/functions/office", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, action }),
    cache: "no-store",
  });
  const ans = await res.json();
  if (res.status === 401) lock();
  if (!res.ok) throw Error(ans.error || "Request failed");
  return ans;
}
const run = (fn) => async (e) => {
  e?.preventDefault();
  const btn = e?.currentTarget;
  if (btn) btn.disabled = true;
  $("error").textContent = $("editError").textContent = "";
  try {
    await fn();
  } catch (err) {
    $($("editor").open ? "editError" : "error").textContent = err.message;
  } finally {
    if (btn) btn.disabled = false;
  }
};
$("send").onclick = run(async () => {
  await api("login");
  $("verify").hidden = false;
  $("send").textContent = "Request another code";
  $("notice").textContent =
    "Check your inbox. The latest code is valid for 10 minutes.";
  $("code").focus();
});
$("verify").onsubmit = run(async () => {
  await api("verify", { code: $("code").value });
  $("verify").hidden = true;
  $("notice").textContent = "Codes go to the registered owner only.";
  $("code").value = "";
  await load();
});
$("exit").onclick = run(async () => {
  try {
    await api("logout");
  } finally {
    lock();
  }
});
async function load() {
  const r = await api("load");
  data = r.rows.sort((a, b) => b.date.localeCompare(a.date));
  $("feeds").textContent =
    Object.entries(r.sync)
      .map(([k, v]) => k + " updated " + new Date(v).toLocaleString("en-IN"))
      .join(" · ") || "No reports received yet";
  $("login").hidden = true;
  $("workspace").hidden = $("exit").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(lock, 30 * 60 * 1000);
  draw();
}
$("refresh").onclick = run(load);
window.addEventListener("pagehide", lock);
window.addEventListener("pageshow", (e) => {
  if (e.persisted) run(load)();
});
function badge(s, label = s) {
  return el(
    "span",
    label,
    "badge " +
      (["Applied", "Won", "Sent", "Interview", "Replied"].includes(s)
        ? "good"
        : ["New", "Review", "Pending", "User confirmed"].includes(s)
          ? "warm"
          : ""),
  );
}
function draw() {
  $("title").textContent = tabs[tab];
  $("sync").textContent = "MK DIGITAL LABS / REPORTS";
  $("tabs").replaceChildren();
  for (let [k, v] of Object.entries(tabs)) {
    const b = el("button", v, k === tab ? "selected" : "");
    b.onclick = () => {
      tab = k;
      page = 0;
      $("status").value = "";
      $("search").value = "";
      draw();
    };
    $("tabs").append(b);
  }
  let rows = data.filter((r) => tab === "All" || r.kind === tab);
  const previous = $("status").value;
  $("status").replaceChildren(
    new Option("All statuses", ""),
    ...[...new Set(rows.map((r) => r.status))]
      .sort()
      .map((x) => new Option(x, x)),
  );
  $("status").value = previous;
  $("status").selectedIndex = Math.max(0, $("status").selectedIndex);
  const days = Number($("period").value),
    since = new Date(Date.now() + 19800000 - (days - 1) * 86400000)
      .toISOString()
      .slice(0, 10);
  const query = $("search").value.toLowerCase().trim();
  filtered = rows.filter(
    (r) =>
      (!days || r.date >= since) &&
      (!$("status").value || r.status === $("status").value) &&
      Object.values(r).join(" ").toLowerCase().includes(query),
  );
  let counts = {},
    kinds = {};
  for (let r of filtered) {
    counts[r.status] = (counts[r.status] || 0) + 1;
    kinds[r.kind] = (kinds[r.kind] || 0) + 1;
  }
  let stats =
    tab === "All"
      ? {
          "Freelance projects": kinds.Lead,
          "Sent emails": kinds.Mail,
          "LinkedIn jobs": kinds.LinkedIn,
          "Other jobs": kinds.Job,
        }
      : tab === "Mail"
        ? {
            "Sent records": filtered.length,
            "Gmail verified": filtered.filter((r) => r.gmail).length,
            Replied: counts.Replied,
            "Delivery issues": (counts.Delayed || 0) + (counts.Bounced || 0),
          }
        : tab === "Lead"
          ? {
              Projects: filtered.length,
              New: counts.New,
              Quoted: counts.Quoted,
              Won: counts.Won,
            }
          : {
              Jobs: filtered.length,
              New: counts.New,
              Applied: counts.Applied,
              Interview: counts.Interview,
            };
  $("cards").replaceChildren(
    ...Object.entries(stats).map(([k, v]) => {
      let c = el("div", k, "card");
      c.append(el("strong", v || 0));
      return c;
    }),
  );
  $("chart").replaceChildren(
    ...Object.entries(counts).map(([s, n]) => badge(s, s + " · " + n)),
  );
  const box = $("records");
  box.replaceChildren();
  const top = el("div", "", "row top");
  for (let t of ["Date", "Company & subject", "Source", "Status", ""])
    top.append(el("span", t));
  box.append(top);
  if (!filtered.length)
    box.append(
      el(
        "div",
        rows.length
          ? "No matches. Try clearing the filters."
          : "No records yet. Add an entry or import a report.",
        "empty",
      ),
    );
  page = Math.min(page, Math.max(0, Math.ceil(filtered.length / 12) - 1));
  for (const r of filtered.slice(page * 12, page * 12 + 12)) {
    let b = el("button", "", "row"),
      c = el("span");
    c.append(el("b", r.company), el("em", r.title));
    b.append(
      el("span", r.date),
      c,
      el("span", r.source || tabs[r.kind]),
      badge(r.status),
      el("span", "↗"),
    );
    b.onclick = () => edit(r);
    box.append(b);
  }
  $("count").textContent = filtered.length
    ? page * 12 +
      1 +
      "–" +
      Math.min(page * 12 + 12, filtered.length) +
      " of " +
      filtered.length
    : "0 records";
  $("previous").disabled = !page;
  $("next").disabled = (page + 1) * 12 >= filtered.length;
  $("export").disabled = !filtered.length;
}
for (let k of ["search", "period", "status"])
  $(k).oninput = () => {
    page = 0;
    draw();
  };
$("previous").onclick = () => {
  page--;
  draw();
};
$("next").onclick = () => {
  page++;
  draw();
};
const labels = {
  kind: "Section",
  date: "Date",
  company: "Company or recipient",
  status: "Status",
  title: "Job, project or email subject",
  source: "Source",
  email: "Contact email",
  quote: "Quote or salary",
  delivery: "Delivery or deadline",
  url: "Source URL (HTTPS)",
  notes: "Notes and next action",
};
function edit(r) {
  current = r;
  $("fields").replaceChildren();
  $("links").replaceChildren();
  $("editError").textContent = "";
  $("editTitle").textContent = r.id ? "Entry details" : "Add entry";
  for (let [key, label] of Object.entries(labels)) {
    let l = el(
      "label",
      label,
      ["title", "notes", "url"].includes(key) ? "wide" : "",
    );
    let f = el(
      key === "kind" ? "select" : key === "notes" ? "textarea" : "input",
    );
    if (key === "kind")
      for (let k of Object.keys(tabs).slice(1)) f.add(new Option(tabs[k], k));
    else if (key === "notes") f.rows = 4;
    else f.type = ["date", "email", "url"].includes(key) ? key : "text";
    f.name = key;
    f.required = ["date", "company", "status", "title"].includes(key);
    f.value = r[key] || "";
    f.maxLength = key === "notes" ? 2000 : 500;
    l.append(f);
    $("fields").append(l);
  }
  for (let [label, url] of [
    ["Open listing", r.url],
    [
      "Open Gmail thread",
      r.gmail &&
        "https://mail.google.com/mail/u/?authuser=krmrityunjay13%40gmail.com#all/" +
          r.gmail,
    ],
  ]) {
    if (!url?.startsWith("https://")) continue;
    let a = el("a", label);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    $("links").append(a, " ");
  }
  $("editor").showModal();
}
$("close").onclick = () => $("editor").close();
$("add").onclick = () =>
  edit({
    kind: tab === "All" ? "Lead" : tab,
    date: new Date(Date.now() + 19800000).toISOString().slice(0, 10),
    status: tab === "Mail" ? "Sent" : "New",
  });
$("entry").onsubmit = run(async () => {
  let row = {
    ...current,
    id: current.id || crypto.randomUUID(),
    ...Object.fromEntries(new FormData($("entry"))),
  };
  await api("save", { rows: [row] });
  $("editor").close();
  await load();
});
$("upload").onclick = () => $("file").click();
$("file").onchange = run(async () => {
  let f = $("file").files[0];
  $("file").value = "";
  if (!f) return;
  let b = JSON.parse(await f.text());
  if (confirm("Import " + b.rows.length + " entries from " + b.feed + "?")) {
    await api("import", { feed: b.feed, rows: b.rows });
    await load();
  }
});
$("export").onclick = () => {
  let keys = Object.keys(labels);
  let cell = (x) => {
    let v = String(x ?? "");
    if (/^\s*[=+@-]/.test(v)) v = "'" + v;
    return '"' + v.replaceAll('"', '""') + '"';
  };
  let csv = [keys, ...filtered.map((r) => keys.map((k) => r[k]))]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
  let a = el("a");
  a.download = "MK-" + tab + ".csv";
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
run(async () => {
  try {
    await load();
  } catch (e) {
    lock();
    if (e.message !== "Sign in to continue.") throw e;
  }
})();
