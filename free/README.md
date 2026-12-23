# Free-tier launch

The Netlify build reuses the main HTML and demos. It never publishes main.py, secrets, or the Worker source. The Docker app still uses PostgreSQL. This deployment stores verified forms in Netlify and can copy them into a separate D1 database. No existing PostgreSQL records are migrated.

## Launch the public site first

1. In Netlify Free, import the existing GitHub repository, production branch main, with the repository root as base. Keep automatic builds enabled. netlify.toml runs node free/build.mjs and publishes dist. Check plan and credit use before launch. Leave any paid upgrades and auto-recharge disabled.
2. Enable form detection and redeploy. Confirm a form named project appears. In project notifications add a verified form submission email notification for project to krmrityunjay13@gmail.com. Use a controlled test enquiry to check both the inbox and Forms dashboard. If form detection is missing the page directs visitors to email.
3. Set CALENDLY_URL to a public event such as https://calendly.com/your-account/discovery and rebuild. Until configured the booking link opens an email request. Appointments are managed in Calendly, not in D1.
4. Use the assigned netlify.app URL. The build uses Netlify URL for canonical tags and sitemap.xml. For a custom domain set SITE_URL to the HTTPS origin. In Google Search Console add the exact URL-prefix property. Set GOOGLE_SITE_VERIFICATION to the HTML tag content token only, redeploy, verify ownership and submit /sitemap.xml. Inspect the homepage. Indexing is Google's decision.
5. Production pushes publish through Netlify once GitHub is linked. Confirm the correct account and repository before authorizing access. Avoid exposing production variables to untrusted preview builds.

## Cloudflare Workers Free

In the repository root with Node 24 and Wrangler 4, authenticate with your Cloudflare account. Use a dedicated database. Skip creation if already provisioned.

    npx wrangler@4 login
    npx wrangler@4 d1 create mk-leads
    cp free/wrangler.example.json free/wrangler.json

Replace REPLACE_WITH_D1_DATABASE_ID in the ignored copy with the returned ID. Run the commands below with that config.

    npx wrangler@4 d1 execute mk-leads --remote --file=free/schema.sql --config free/wrangler.json
    npx wrangler@4 deploy --config free/wrangler.json
    npx wrangler@4 secret put ADMIN_TOKEN --config free/wrangler.json
    npx wrangler@4 secret put INGEST_TOKEN --config free/wrangler.json

Use two different random values of at least 32 characters, saved in a password manager. Administrative and import endpoints deny requests without configured secrets. Set WORKER_URL in Netlify to the HTTPS Worker origin for builds and functions. Set INGEST_TOKEN only for the production function runtime to match the Worker secret. Do not add ADMIN_TOKEN to Netlify. Redeploy, then unlock /admin with ADMIN_TOKEN. The verified event handler sends enquiries to /ingest. The public chat uses Workers AI and falls back to the local service guide on errors. Set Cloudflare rate limits appropriate to your traffic and check usage. Deploy Worker changes separately with the deploy command above.

Optional LeadPilot integration uses Worker secrets LP_URL (HTTPS), LP_SPACE, LP_EMAIL and LP_PASSWORD for a dedicated agent. A new unique form reference triggers a single export attempt. Check Netlify verified forms against the dashboard after outages and review remote CRM entries before retrying. Do not collect sensitive details through the brief. Keep retention and deletion consistent across all systems.

## Validation

    npm install --no-save --package-lock=false jsdom@31
    node free/test.mjs
    node free/build.mjs

The tests use mocked network responses and in-memory SQLite. The final build replaces the fixture output. Local builds default to https://localhost unless SITE_URL is set. The free build omits /admin until WORKER_URL is provided. No AI provider credentials are sent to the browser. Rebuilds replace dist only.
