// Netlify calls this handler only for verified form events.
export default {
  async formSubmitted(event) {
    const { WORKER_URL, INGEST_TOKEN } = process.env;
    if (!WORKER_URL) return;
    if (!INGEST_TOKEN || INGEST_TOKEN.length < 32)
      throw Error("Set INGEST_TOKEN");
    const { person, email, service, notes, reference } = event.data;
    const url = new URL("/ingest", WORKER_URL);
    if (url.protocol !== "https:") throw Error("Worker must use HTTPS");
    const r = await fetch(url, {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + INGEST_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: person, email, service, notes, reference }),
    });
    if (!r.ok) throw Error("CRM import failed: " + r.status);
  },
};
