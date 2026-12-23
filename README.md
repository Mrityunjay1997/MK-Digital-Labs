# MK Digital Labs

FastAPI serves the public studio website, 12 interactive concept previews and an owner dashboard. PostgreSQL 16 stores leads, unique call slots, notes and integration job states. All demo transactions are simulations. Serve through FastAPI, not as a static directory.

## Run locally

Use Docker with Compose v2 and OpenSSL. From a terminal on macOS or Linux:

    git clone https://github.com/Mrityunjay1997/MK-Digital-Labs.git
    cd MK-Digital-Labs
    sh start.sh

Open http://localhost:8080 and http://localhost:8080/admin. The first run generates a private .env. Use its ADMIN_TOKEN to unlock the dashboard. The token stays in page memory. Save pending edits before searching, refreshing, filtering or signing out. Run docker compose down to stop. Preserve the database volume and back it up. Changing the .env password alone does not rotate the database role password.

## Project enquiries and appointments

The form collects a brief with an optional 30-minute call. Default availability is weekdays at 11:00, 15:00 and 18:00 India time with 12 hours notice across 15 calendar days. Edit slots() in main.py to change availability. Visitors see local times and can download an ICS event. A slot is reserved on this site only. The owner sends the meeting link separately and checks for external calendar conflicts. To reschedule, release the slot in Admin and coordinate with the client. Updates do not send cancellation notices.

## Optional integrations

Edit .env and run sh start.sh again. Keep production secrets outside Git.

- SMTP_HOST, SMTP_PORT (587), SMTP_USER, SMTP_PASSWORD, SMTP_FROM and NOTIFY_TO enable staff alerts over STARTTLS. Review the default recipient before launch. Client email is the reply-to address. No marketing messages are sent.
- LP_URL, LP_SPACE, LP_EMAIL and LP_PASSWORD enable one-way creation in LeadPilot AI. Use an HTTPS base URL and dedicated agent in an agency workspace. The connector logs in with X-LeadPilot, creates a Website lead via /api/leads/0 and signs out. Service maps to property, contact to email, and due to the call time or next day in India time. Stage starts at 0 with zero value and no marketing consent. Later edits are local.
- Jobs are queued only for new submissions with complete configuration. Admin shows sent or remote ID on success. Check the provider before replaying a failed or interrupted job to avoid duplicates. After reconciling, a database operator can set that job's state to queued by lead_id and kind.
- OPENAI_API_KEY and optionally OPENAI_MODEL enable the Responses API. Only the current question is sent with the studio instructions. The service guide is used when the provider is unavailable. Set an account spending cap and monitor usage.

## Domain and search

On a Docker host point a domain you control at the server, open ports 80 and 443 and set DOMAIN to the bare hostname and PUBLIC_URL to its full https URL without a trailing slash. Start with sh start.sh --profile domain. Caddy handles TLS. Keep port 8080 on loopback. The Compose subnet reserves 172.29.182.10 for the trusted proxy. If changing it, update FORWARDED_ALLOW_IPS too. Limit traffic at the edge in addition to the app's per-process limits.

Check /healthz, /robots.txt, /sitemap.xml, the canonical URL and Organization markup. Verify ownership in Google Search Console, submit the sitemap and inspect the homepage. The demos are dialogs on the homepage. They have no separate indexed URLs. Confirm contact details, project rates, availability, privacy disclosures and retention policy before public launch.

## Native tests

Use Python 3.12 with pip install -r requirements.txt. Set TEST_DATABASE_URL to a disposable PostgreSQL database with schema creation permission and run python -m unittest -v. The test creates and drops a unique test schema. Provider requests are mocked. To run the app natively export DATABASE_URL, PUBLIC_URL and a random ADMIN_TOKEN of at least 32 characters, then run uvicorn main:app --port 8080.

For DOM interaction tests use Node 24 and run npm install --no-save --package-lock=false jsdom@31 then node test_ui.cjs. These tests stub the API and dialog methods. They do not test actual provider delivery or CSS layout.

## Phase 3

See [Netlify and Cloudflare launch instructions](free/README.md) for the free-tier site, optional CRM sync, Calendly and search setup.
