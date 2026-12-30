const $ = (x) => document.getElementById(x);
const el = (tag, text = "", cls = "") => {
  let n = document.createElement(tag);
  n.textContent = text;
  n.className = cls;
  return n;
};
const tabs = {
  All: "Overview",
  Daily: "Worldwide jobs",
  Stats: "Job statistics",
  Lead: "Freelance projects",
  Mail: "Sent emails",
  LinkedIn: "LinkedIn jobs",
  Job: "Other jobs",
};
let tab =
    location.hash === "#jobs"
      ? "Daily"
      : location.hash === "#stats"
        ? "Stats"
        : "All",
  data = [],
  filtered = [],
  page = 0,
  current = null,
  timer;
if (tab === "Daily") $("period").value = "7";
function lock() {
  clearTimeout(timer);
  data = [];
  filtered = [];
  current = null;
  $("editor").close();
  $("detail").close();
  for (const key of [
    "info",
    "buttons",
    "role",
    "employer",
    "graphs",
    "region",
    "mode",
    "employment",
    "detailError",
  ])
    $(key).replaceChildren();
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
    $(
      $("editor").open
        ? "editError"
        : $("detail").open
          ? "detailError"
          : "error",
    ).textContent = err.message;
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
const today = (ago = 0) =>
  new Date(Date.now() + 19800000 - ago * 86400000).toISOString().slice(0, 10);
const isJob = (r) =>
  ["Job", "LinkedIn"].includes(r.kind) ||
  (r.kind === "Lead" &&
    r.status !== "Unverified" &&
    r.source !== "Website form");
function attribute(r, key) {
  if (key === "employment" && r.kind === "Lead") return "Freelance";
  if (key === "region")
    return r.location || r.title.split(" · ")[1] || "Unspecified";
  return r[key] || "Unspecified";
}
function opportunities() {
  const map = new Map();
  for (const r of data.filter(isJob)) {
    const url = r.applyUrl || r.url;
    let id = r.id;
    if (url)
      try {
        const u = new URL(url);
        u.hash = "";
        for (const k of [...u.searchParams.keys()])
          if (k.startsWith("utm_") || k === "gh_src") u.searchParams.delete(k);
        id = u.href.replace(/\/$/, "");
      } catch {}
    const prev = map.get(id);
    if (
      !prev ||
      (["New", "Review"].includes(prev.status) &&
        !["New", "Review"].includes(r.status))
    )
      map.set(id, r);
  }
  return [...map.values()];
}
$("clear").onclick = () => {
  for (let key of ["status", "mode", "employment", "region", "search"])
    $(key).value = "";
  $("period").value = "0";
  page = 0;
  draw();
};
function apply(r) {
  const url = r.applyUrl || r.url;
  const status = r.status.trim().toLowerCase();
  let reason = "";
  if (
    ![
      "new",
      "review",
      "saved",
      "open",
      "draft",
      "pending",
      "interested",
    ].includes(status)
  )
    reason = r.status;
  else if (r.deadline && r.deadline < today()) reason = "Deadline passed";
  else if (!url) reason = "No application link";
  else
    try {
      if (new URL(url).protocol !== "https:") reason = "Invalid link";
    } catch {
      reason = "Invalid link";
    }
  if (reason) return badge(reason);
  const a = el("a", "Apply ↗", "apply");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.setAttribute("aria-label", "Apply at " + r.company + " in a new tab");
  a.title = new URL(url).hostname;
  return a;
}
function listing(r) {
  const wrap = el("article", "", "vacancy"),
    b = el("button", "", "vacancyText");
  const when =
    r.date === today() ? "Today" : r.date === today(1) ? "Yesterday" : r.date;
  b.append(el("small", when + "  /  " + r.company), el("strong", r.title));
  const meta = [
    attribute(r, "region"),
    attribute(r, "employment"),
    attribute(r, "mode"),
    r.quote,
  ].filter((s) => s && s !== "Unspecified");
  b.append(el("span", meta.join("  ·  ") || r.source));
  b.onclick = () => details(r);
  let side = el("div", "", "actions"),
    action = apply(r);
  if (action.tagName === "A") side.append(badge(r.status));
  const open = el("button", "Details");
  open.onclick = () => details(r);
  side.append(open, action);
  wrap.append(b, side);
  return wrap;
}
function details(r) {
  $("employer").textContent = r.company + " · " + r.status;
  $("role").textContent = r.title;
  $("detailError").textContent = "";
  const info = $("info"),
    buttons = $("buttons");
  info.replaceChildren();
  buttons.replaceChildren();
  const dl = el("dl");
  for (const [name, val] of [
    ["Found", r.date],
    ["Source", r.source],
    ["Location", attribute(r, "region")],
    ["Work mode", attribute(r, "mode")],
    ["Job type", attribute(r, "employment")],
    ["Pay / quote", r.quote || "Not listed"],
    ["Posted", r.posted],
    ["Deadline", r.deadline],
    ["Delivery", r.delivery],
    ["Eligibility", r.eligibility],
    ["Requirements", r.requirements],
    ["Notes", r.notes],
  ])
    if (val) dl.append(el("dt", name), el("dd", val));
  info.append(dl);
  const a = apply(r);
  if (a.tagName === "A") {
    info.append(
      el(
        "p",
        "Apply opens " +
          a.title +
          ". Complete the application there, then confirm it here.",
        "detailNote",
      ),
    );
    buttons.append(a);
  }
  if (
    r.url &&
    (a.tagName !== "A" || (r.applyUrl && r.applyUrl !== r.url)) &&
    r.url.startsWith("https://")
  ) {
    const source = el("a", "Listing ↗");
    source.href = r.url;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    buttons.append(source);
  }
  const change = el("button", "Edit entry");
  change.onclick = () => {
    $("detail").close();
    edit(r);
  };
  buttons.append(change);
  if (
    [
      "new",
      "saved",
      "review",
      "pending",
      "open",
      "draft",
      "interested",
    ].includes(r.status.toLowerCase())
  ) {
    const done = el("button", "Mark applied");
    done.onclick = run(async () => {
      if (!confirm("Have you submitted this application to " + r.company + "?"))
        return;
      await api("save", { rows: [{ ...r, status: "Applied" }] });
      $("detail").close();
      await load();
    });
    buttons.append(done);
  }
  $("detail").showModal();
}
$("dismiss").onclick = () => $("detail").close();
function graphs() {
  const target = $("graphs");
  target.replaceChildren();
  if (!filtered.length) {
    target.append(
      el("p", "No jobs in this selection. Try a wider date range.", "empty"),
    );
    return;
  }
  const trend = el("section", "", "trend");
  trend.append(
    el("h2", "Daily discoveries"),
    el(
      "p",
      "Jobs by date found, India time · most recent 14 days in this period",
    ),
  );
  const cols = el("div", "", "columns");
  const range = Math.min(14, Number($("period").value) || 14);
  const series = Array.from({ length: range }, (_, i) =>
    today(range - 1 - i),
  ).map((d) => [d, filtered.filter((r) => r.date === d).length]);
  const peak = Math.max(1, ...series.map((x) => x[1]));
  for (const [day, n] of series) {
    const col = el("div", "", "col"),
      bar = el("i");
    bar.style.height = (n / peak) * 95 + 2 + "px";
    col.title = day + ": " + n;
    col.append(el("b", n), bar, el("span", day.slice(8)));
    cols.append(col);
  }
  trend.append(cols);
  target.append(trend);
  for (const [label, get] of [
    ["Application status", (r) => r.status],
    ["Work arrangement", (r) => attribute(r, "mode")],
    ["Employment type", (r) => attribute(r, "employment")],
    ["Top locations", (r) => attribute(r, "region")],
    ["Sources", (r) => r.source || r.kind],
  ]) {
    const section = el("section"),
      groups = new Map();
    section.append(el("h2", label));
    for (const r of filtered) groups.set(get(r), (groups.get(get(r)) || 0) + 1);
    for (const [k, v] of [...groups].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
      let line = el("div", "", "statline"),
        track = el("div", "", "track"),
        fill = el("i");
      fill.style.width = (v * 100) / filtered.length + "%";
      track.append(fill);
      line.append(el("span", k), track, el("b", v));
      section.append(line);
    }
    target.append(section);
  }
}

function draw() {
  const board = ["Daily", "Stats"].includes(tab);
  const statsOnly = tab === "Stats";
  $("title").textContent = tabs[tab];
  $("sync").textContent = board
    ? "WORLDWIDE / DATE FOUND · IST"
    : "MK DIGITAL LABS / REPORTS";
  $("filters").hidden = !board;
  $("graphs").hidden = !statsOnly;
  if (!statsOnly) $("graphs").replaceChildren();
  $("pages").hidden = $("records").hidden = statsOnly;
  $("chart").hidden = board;
  $("add").hidden = statsOnly;
  $("tabs").replaceChildren();
  for (let [k, v] of Object.entries(tabs)) {
    const b = el("button", v, k === tab ? "selected" : "");
    b.onclick = () => {
      const retain = board && ["Daily", "Stats"].includes(k);
      tab = k;
      history.replaceState(
        null,
        "",
        location.pathname +
          (k === "Daily" ? "#jobs" : k === "Stats" ? "#stats" : ""),
      );
      if (retain) {
        page = 0;
        draw();
        return;
      }
      $("period").value = k === "Daily" ? "7" : "0";
      for (let id of ["mode", "employment", "region"]) $(id).value = "";
      page = 0;
      $("status").value = "";
      $("search").value = "";
      draw();
    };
    $("tabs").append(b);
  }
  let rows = board
    ? opportunities()
    : data.filter((r) => tab === "All" || r.kind === tab);
  if (board) {
    for (const [id, label] of [
      ["employment", "All types"],
      ["mode", "All work modes"],
      ["region", "All locations"],
    ]) {
      const node = $(id),
        last = node.value;
      node.replaceChildren(
        new Option(label, ""),
        ...[...new Set(rows.map((r) => attribute(r, id)))]
          .sort()
          .map((v) => new Option(v, v)),
      );
      node.value = last;
      if (node.selectedIndex < 0) node.selectedIndex = 0;
    }
  }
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
      (!days || (r.date >= since && r.date <= today())) &&
      (!board ||
        ["mode", "employment", "region"].every(
          (id) => !$(id).value || attribute(r, id) === $(id).value,
        )) &&
      (!$("status").value || r.status === $("status").value) &&
      Object.values(r).join(" ").toLowerCase().includes(query),
  );
  let counts = Object.create(null),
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
  if (board)
    stats = {
      "Jobs found": filtered.length,
      "New today": filtered.filter((r) => r.date === today()).length,
      Remote: filtered.filter((r) => attribute(r, "mode") === "Remote").length,
      "Applied or beyond": filtered.filter((r) =>
        ["applied", "interview", "offer", "hired"].includes(
          r.status.toLowerCase(),
        ),
      ).length,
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
  $("export").disabled = !filtered.length;
  if (statsOnly) {
    graphs();
    return;
  }
  const top = el("div", "", "row top");
  for (let t of ["Date", "Company & subject", "Source", "Status", ""])
    top.append(el("span", t));
  if (!board) box.append(top);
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
    if (board) {
      box.append(listing(r));
      continue;
    }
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
    b.onclick = () => (isJob(r) ? details(r) : edit(r));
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
for (let k of ["search", "period", "status", "region", "mode", "employment"])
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
  employment: "Employment type",
  mode: "Work arrangement",
  location: "Location",
  eligibility: "Work rights or sponsorship",
  posted: "Date posted",
  deadline: "Closing date",
  applyUrl: "Application URL (HTTPS)",
  requirements: "Requirements",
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
      ["title", "notes", "url", "applyUrl", "requirements"].includes(key)
        ? "wide"
        : "",
    );
    let f = el(
      key === "kind" ? "select" : key === "notes" ? "textarea" : "input",
    );
    if (key === "kind")
      for (let k of ["Lead", "Mail", "LinkedIn", "Job"])
        f.add(new Option(tabs[k], k));
    else if (key === "notes") f.rows = 4;
    else
      f.type = ["date", "posted", "deadline"].includes(key)
        ? "date"
        : key === "applyUrl"
          ? "url"
          : ["email", "url"].includes(key)
            ? key
            : "text";
    if (["mode", "employment"].includes(key)) {
      f = el("select");
      f.add(new Option("Unspecified", ""));
      for (const v of new Set(
        [
          ...(key === "mode"
            ? ["Remote", "On-site", "Hybrid"]
            : [
                "Full-time",
                "Part-time",
                "Freelance",
                "Contract",
                "Internship",
              ]),
          r[key],
        ].filter(Boolean),
      ))
        f.add(new Option(v, v));
    }
    if (
      [
        "employment",
        "mode",
        "location",
        "eligibility",
        "posted",
        "deadline",
        "applyUrl",
        "requirements",
      ].includes(key)
    )
      l.classList.add("jobOnly");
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
  const kind = $("entry").elements.kind;
  kind.onchange = () =>
    document
      .querySelectorAll(".jobOnly")
      .forEach((l) => (l.hidden = kind.value === "Mail"));
  kind.onchange();
  $("editor").showModal();
}
$("close").onclick = () => $("editor").close();
$("add").onclick = () =>
  edit({
    kind: tab === "All" ? "Lead" : tab === "Daily" ? "Job" : tab,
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
