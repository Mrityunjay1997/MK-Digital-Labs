import {
  readFileSync as read,
  writeFileSync as write,
  cpSync,
  rmSync,
} from "node:fs";
const {
  URL: site,
  SITE_URL,
  CALENDLY_URL,
  WORKER_URL,
  GOOGLE_SITE_VERIFICATION,
} = process.env;
function origin(s) {
  const u = new URL(s);
  if (u.protocol !== "https:" || u.href !== u.origin + "/")
    throw Error("Expected an HTTPS origin");
  return u.origin;
}
const url = origin(SITE_URL || site || "https://localhost") + "/";
if (process.env.NETLIFY === "true" && url === "https://localhost/")
  throw Error("Set SITE_URL");
const api = WORKER_URL ? origin(WORKER_URL) : "";
let booking = "";
if (CALENDLY_URL) {
  const u = new URL(CALENDLY_URL);
  if (
    u.origin !== "https://calendly.com" ||
    !/^\/[\w-]+\/[\w-]+\/?$/.test(u.pathname)
  )
    throw Error("Expected a public Calendly event URL");
  booking = u.origin + u.pathname;
}
if (GOOGLE_SITE_VERIFICATION && !/^[\w-]+$/.test(GOOGLE_SITE_VERIFICATION))
  throw Error("Expected verification token");
rmSync("dist", { recursive: true, force: true });
cpSync("public", "dist", { recursive: true });
let html = read("public/index.html", "utf8");
function swap(from, to, insert) {
  const i = html.indexOf(from),
    j = html.indexOf(to, i + from.length);
  if (i < 0 || j < 0) throw Error("Missing markup: " + from);
  html = html.slice(0, i) + insert + html.slice(j);
}
const schema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "MK Digital Labs",
  url,
  email: "krmrityunjay13@gmail.com",
  founder: {
    "@type": "Person",
    name: "Mrityunjay Kumar",
    url: "https://mrityunjaykumar.vercel.app/",
  },
};
html = html
  .replace(
    "</head>",
    `
<link rel="canonical" href="${url}"><meta property="og:url" content="${url}">
<meta property="og:title" content="MK Digital Labs | Websites, mobile apps and AI automation">
<meta property="og:description" content="Try web and mobile apps, AI workflows and cloud tools. Request a custom quote.">
<meta property="og:image" content="${url}work0.webp"><meta property="og:type" content="website">
${GOOGLE_SITE_VERIFICATION ? '<meta name="google-site-verification" content="' + GOOGLE_SITE_VERIFICATION + '">' : ""}
<script type="application/ld+json">${JSON.stringify(schema)}</script>
</head>`,
  )
  .replace(
    "Questions may be processed by OpenAI.",
    "Questions may be processed by Cloudflare Workers AI.",
  );
const link = booking
  ? '<a class="link" target="_blank" rel="noopener noreferrer" href="' +
    booking +
    '">Book a discovery call on Calendly</a>'
  : '<a class="link" href="mailto:krmrityunjay13@gmail.com?subject=Discovery%20call">Request a discovery call by email</a>';
html = html
  .replace(
    '<form id="request">',
    `${link}<form id="request" name="project" method="POST" action="/thanks.html" data-netlify="true" netlify-honeypot="company-url">
<label hidden>Leave empty<input name="company-url" tabindex="-1" autocomplete="off"></label>
<input type="hidden" name="reference" id="reference">
`,
  )
  .replace('name="contact"', 'name="email"');
swap(
  "><label\n          >Optional 30-minute",
  "><small\n          >We’ll use",
  "",
);
swap('<a class="link" id="calendar"', "</div>", link);
swap(
  "async function loadSlots()",
  "function demo(shop)",
  read("free/client.js", "utf8").replace("__AI__", String(Boolean(api))) + "\n",
);
cpSync("free/office", "dist/admin", { recursive: true });
write("dist/index.html", html.replace("</footer>", '<a href="/admin/" rel="nofollow">Admin</a></footer>'));
write(
  "dist/thanks.html",
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Enquiry | MK Digital Labs</title><body style="font:18px Arial;margin:10%"><h1>Thanks for getting in touch.</h1><p>We’ll follow up by email.</p>${link}<p><a href="/">Back to MK Digital Labs</a></p></body></html>`,
);
write(
  "dist/robots.txt",
  "User-agent: *\nDisallow: /api/\nDisallow: /admin\nSitemap: " +
    url +
    "sitemap.xml\n",
);
write(
  "dist/sitemap.xml",
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' +
    url +
    "</loc></url></urlset>",
);
if (api) {
  const dashboard = read("admin.html", "utf8")
    .replace(
      "rows.filter((x) => Date.parse(x.slot) > Date.now()).length +",
      'rows.filter((x) => x.stage === "Won").length +',
    )
    .replace(" upcoming calls", " won");
  write("dist/admin.html", dashboard);
  write(
    "dist/_redirects",
    "/api/* " + api + "/api/:splat 200!\n/crm /admin.html 200\n",
  );
}
