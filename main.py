import os, secrets, threading, time, smtplib, ssl, logging, json
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from email.message import EmailMessage
from typing import Literal
from collections import defaultdict, deque
from xml.sax.saxutils import escape
import psycopg, httpx
from psycopg.rows import dict_row
from fastapi import FastAPI, Depends, HTTPException, Request, Response
from fastapi.responses import (
    RedirectResponse,
    FileResponse,
    HTMLResponse,
    PlainTextResponse,
)
from fastapi.staticfiles import StaticFiles
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr, Field, ConfigDict, AwareDatetime
from pathlib import Path

env = os.getenv
ist = ZoneInfo("Asia/Kolkata")
utc = timezone.utc


def db():
    return psycopg.connect(
        os.environ["DATABASE_URL"], row_factory=dict_row, connect_timeout=5
    )


def base():
    return env("PUBLIC_URL", "http://localhost:8080").rstrip("/")


def ready(kind):
    keys = {
        "email": ["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM", "NOTIFY_TO"],
        "pilot": ["LP_URL", "LP_SPACE", "LP_EMAIL", "LP_PASSWORD"],
        "assistant": ["OPENAI_API_KEY"],
    }
    return all(env(k) for k in keys[kind])


def deliver(row):
    slot = row["slot"].astimezone(utc).isoformat() if row["slot"] else "No call booked"
    brief = f"{row['name']} <{row['email']}>\n{row['service']}\n{row['notes']}\nMeeting: {slot}"
    if row["kind"] == "email":
        msg = EmailMessage()
        msg["Subject"] = f"MK Digital Labs enquiry #{row['id']}"
        msg["From"] = env("SMTP_FROM")
        msg["To"] = env("NOTIFY_TO")
        msg["Reply-To"] = row["email"]
        msg.set_content(brief + "\n" + base() + "/admin")
        with smtplib.SMTP(
            env("SMTP_HOST"), int(env("SMTP_PORT", "587")), timeout=12
        ) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            smtp.login(env("SMTP_USER"), env("SMTP_PASSWORD"))
            smtp.send_message(msg)
        return "sent"
    owner = env("LP_EMAIL").lower()
    due = (
        (row["slot"] or row["created"] + timedelta(days=1))
        .astimezone(ist)
        .replace(tzinfo=None)
        .isoformat(timespec="minutes")
    )
    with httpx.Client(
        base_url=env("LP_URL"), headers={"X-LeadPilot": "1"}, timeout=10
    ) as client:
        client.post(
            "/api/login",
            json=dict(space=env("LP_SPACE"), email=owner, password=env("LP_PASSWORD")),
        ).raise_for_status()
        try:
            data = dict(
                name=row["name"],
                contact=row["email"],
                property=row["service"],
                source="Website",
                stage=0,
                value=0,
                due=due,
                owner=owner,
                note=f"MK #{row['id']}\n" + brief,
                consent=False,
            )
            return str(
                client.post("/api/leads/0", json=data).raise_for_status().json()["id"]
            )
        finally:
            try:
                client.post("/api/logout")
            except httpx.HTTPError:
                pass


def process():
    with db() as c:
        row = c.execute(
            """select l.*,j.kind from jobs j join leads l on l.id=j.lead_id where j.state='queued' order by l.id limit 1 for update of j skip locked"""
        ).fetchone()
        if not row:
            return False
        key = (row["id"], row["kind"])
        c.execute("update jobs set state='sending' where lead_id=%s and kind=%s", key)
    try:
        result = "done: " + deliver(row)
    except Exception as e:
        result = "check: " + type(e).__name__
    with db() as c:
        c.execute(
            "update jobs set state=%s where lead_id=%s and kind=%s", (result, *key)
        )
    return True


def worker(stop):
    while not stop.is_set():
        try:
            if process():
                continue
        except Exception:
            logging.warning("Outbox unavailable")
        stop.wait(3)


@asynccontextmanager
async def lifespan(app):
    if len(env("ADMIN_TOKEN", "")) < 32:
        raise RuntimeError("Set a random ADMIN_TOKEN of at least 32 characters")
    with db() as c:
        c.execute(
            """create table if not exists leads(id bigserial primary key,created timestamptz default now(),name text not null,email text not null,service text not null,notes text not null,slot timestamptz unique,stage text default 'New',memo text default '');
  create table if not exists jobs(lead_id bigint references leads(id),kind text,state text default 'queued',primary key(lead_id,kind));"""
        )
    stop = threading.Event()
    thread = threading.Thread(target=worker, args=(stop,), daemon=True)
    thread.start()
    try:
        yield
    finally:
        stop.set()
        thread.join(4)


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
limits = defaultdict(deque)


@app.middleware("http")
async def guard(req: Request, call_next):
    if req.method in ("POST", "PATCH") or req.url.path.startswith("/api/admin"):
        now = time.monotonic()
        if len(limits) > 4096:
            for k in list(limits):
                if not limits[k] or limits[k][-1] < now - 600:
                    del limits[k]
        key = (
            req.client.host,
            req.url.path.split("/")[2] if req.url.path.startswith("/api/") else "other",
        )
        q = limits[key]
        while q and q[0] < now - 600:
            q.popleft()
        if len(q) >= {"leads": 8, "chat": 24}.get(key[1], 120):
            return PlainTextResponse("Try again later", 429)
        q.append(now)
        if int(req.headers.get("content-length", "0")) > 16000:
            return Response(status_code=413)
    res = await call_next(req)
    res.headers["X-Content-Type-Options"] = "nosniff"
    res.headers["X-Frame-Options"] = "DENY"
    if req.url.path.startswith(("/api", "/admin")):
        res.headers.update({"Cache-Control": "no-store", "X-Robots-Tag": "noindex"})
    return res


def admin(auth: HTTPAuthorizationCredentials = Depends(HTTPBearer())):
    if not secrets.compare_digest(
        auth.credentials.encode(), os.environ["ADMIN_TOKEN"].encode()
    ):
        raise HTTPException(401, "Invalid token")


def slots():
    now = datetime.now(ist)
    for i in range(15):
        day = now + timedelta(days=i)
        if day.weekday() >= 5:
            continue
        for hour in (11, 15, 18):
            dt = day.replace(hour=hour, minute=0, second=0, microsecond=0)
            if dt > now + timedelta(hours=12):
                yield dt.astimezone(utc)


@app.get("/healthz")
def health():
    with db() as c:
        c.execute("select id from leads limit 1")
    return {"ok": True}


@app.get("/api/slots")
def available():
    with db() as c:
        busy = {r["slot"] for r in c.execute("select slot from leads where slot>now()")}
    return [d for d in slots() if d not in busy]


class Enquiry(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    name: str = Field(min_length=1, max_length=70)
    email: EmailStr = Field(max_length=190)
    service: Literal[
        "Business website",
        "Online store",
        "Custom web app",
        "Website care",
        "Help me decide",
    ]
    notes: str = Field(min_length=1, max_length=1000)
    slot: AwareDatetime | None = None


@app.post("/api/leads", status_code=201)
def submit(v: Enquiry):
    if v.slot and v.slot not in slots():
        raise HTTPException(409, "Please choose a current slot.")
    with db() as c:
        row = c.execute(
            "insert into leads(name,email,service,notes,slot) values(%s,%s,%s,%s,%s) on conflict(slot) do nothing returning id",
            (v.name, v.email, v.service, v.notes, v.slot),
        ).fetchone()
        if not row:
            raise HTTPException(409, "That time was just booked.")
        for kind in ("email", "pilot"):
            if ready(kind):
                c.execute(
                    "insert into jobs(lead_id,kind) values(%s,%s)", (row["id"], kind)
                )
    return row


@app.get("/api/admin", dependencies=[Depends(admin)])
def dashboard():
    with db() as c:
        rows = c.execute(
            """select l.*,(select json_object_agg(kind,state) from jobs where lead_id=l.id) jobs from leads l order by id desc"""
        ).fetchall()
    return dict(
        leads=rows, configured=[k for k in ["email", "pilot", "assistant"] if ready(k)]
    )


class Edit(BaseModel):
    stage: Literal["New", "Contacted", "Proposal", "Won", "Lost"]
    memo: str = Field(max_length=3000)
    cancel: bool = False


@app.patch("/api/admin/{id}", dependencies=[Depends(admin)])
def edit(id: int, v: Edit):
    with db() as c:
        if not c.execute(
            "update leads set stage=%s,memo=%s,slot=case when %s then null else slot end where id=%s",
            (v.stage, v.memo, v.cancel, id),
        ).rowcount:
            raise HTTPException(404)
    return {"ok": True}


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=500)


@app.post("/api/chat")
def chat(v: Question):
    facts = "Business websites from $500 for five pages. Online stores from $1,500. Custom web apps from $2,000. Maintenance from $75/month. Use Start a project to request a quote or book a 30-minute call."
    if ready("assistant"):
        try:
            r = httpx.post(
                "https://api.openai.com/v1/responses",
                headers={"Authorization": "Bearer " + env("OPENAI_API_KEY")},
                json={
                    "model": env("OPENAI_MODEL", "gpt-4.1-mini"),
                    "store": False,
                    "max_output_tokens": 200,
                    "instructions": "You advise MK Digital Labs prospects. Only answer about studio services. Never invent prices, dates or commitments. Ask one relevant scoping question. "
                    + facts,
                    "input": v.question,
                },
                timeout=15,
            ).raise_for_status()
            return dict(
                answer=next(
                    p["text"]
                    for item in r.json()["output"]
                    for p in item.get("content", [])
                    if p["type"] == "output_text"
                ),
                mode="AI",
            )
        except Exception:
            pass
    q = v.question.lower()
    for keys, i in [
        ("shop store commerce sell", 1),
        ("care maintenance update", 3),
        ("portal app dashboard", 2),
        ("call meet book", 4),
        ("business portfolio website", 0),
    ]:
        if any(k in q for k in keys.split()):
            return dict(
                answer=facts.split(". ")[i]
                + (". " + facts.split(". ")[4] if i != 4 else ""),
                mode="Service guide",
            )
    return dict(answer=facts, mode="Service guide")


@app.get("/robots.txt")
def robots():
    return PlainTextResponse(
        "User-agent: *\nDisallow: /api/\nDisallow: /admin\nSitemap: "
        + base()
        + "/sitemap.xml"
    )


@app.get("/sitemap.xml")
def sitemap():
    return Response(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'
        + escape(base())
        + "/</loc></url></urlset>",
        media_type="application/xml",
    )


@app.get("/admin")
def panel():
    return FileResponse("admin.html")


@app.get("/index.html")
def canonical():
    return RedirectResponse("/", status_code=301)


@app.get("/")
def home():
    url = base() + "/"
    schema = {
        "@context": "https://schema.org",
        "@type": "Organization",
        "name": "MK Digital Labs",
        "url": url,
        "email": "krmrityunjay13@gmail.com",
    }
    meta = f'<link rel="canonical" href="{escape(url)}"><meta property="og:url" content="{escape(url)}"><meta property="og:title" content="MK Digital Labs | Web design and development"><meta property="og:image" content="{escape(url)}work0.webp"><script type="application/ld+json">{json.dumps(schema)}</script>'
    return HTMLResponse(
        Path("public/index.html").read_text().replace("</head>", meta + "</head>")
    )


app.mount("/", StaticFiles(directory="public"))
