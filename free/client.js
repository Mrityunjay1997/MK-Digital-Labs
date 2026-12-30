const projectForm = document.getElementById("request");
function start(type) {
  if (type) projectForm.elements.namedItem("service").value = type;
  review.hidden = true;
  projectForm.hidden = false;
  errorMsg.textContent = "";
  brief.showModal();
}
document
  .querySelectorAll("[data-start]")
  .forEach((b) => (b.onclick = () => start(b.dataset.start)));
projectForm.onsubmit = async (e) => {
  e.preventDefault();
  if (!projectForm.elements.notes.value.trim()) {
    errorMsg.textContent = "Please add a short project description.";
    return;
  }
  if (!projectForm.querySelector('input[name="form-name"]')) {
    errorMsg.textContent =
      "Online enquiries are unavailable. Email krmrityunjay13@gmail.com.";
    return;
  }
  submitLead.disabled = true;
  errorMsg.textContent = "Sending…";
  try {
    reference.value ||= crypto.randomUUID();
    const body = new URLSearchParams(new FormData(projectForm));
    const r = await fetch("/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!r.ok) throw Error();
    receipt.textContent =
      "Thanks! Your enquiry has been submitted. We’ll follow up by email.";
    projectForm.reset();
    reference.value = "";
    projectForm.hidden = true;
    review.hidden = false;
  } catch {
    errorMsg.textContent =
      "We couldn’t confirm delivery. Please email krmrityunjay13@gmail.com.";
  } finally {
    submitLead.disabled = false;
  }
};
function guide(question) {
  const entries = [
    [
      /\b(ai|ml|chatbots?|agents?|automation|forecast|machine learning)\b/i,
      "Try the AI lab for sales forecasts and support demos. I can connect a workflow to your website or CRM. What should happen automatically, and what needs a person's approval?",
    ],
    [
      /devops|server|cloud|deploy|pipeline|monitoring/i,
      "Explore Release Room and Pulse Monitor under Cloud & DevOps. I can help with deployments, backups and alerts. What are you hosting today?",
    ],
    [
      /mobile|android|ios|cab|warehouse|logistics|payment|saas|booking/i,
      "I build booking, payment and tracking tools for web and mobile. Try a demo in Projects, then select Build something similar. Which platform do you want to launch first?",
    ],
    [
      /shop|store|commerce|cart|sell/i,
      "Online stores start at $1,500. How many products will you sell?",
    ],
    [
      /portal|dashboard|app|automation/i,
      "Custom apps start at $2,000. What task should your app handle first?",
    ],
    [
      /care|maintain|maintenance|updates/i,
      "Website care starts at $75 per month for updates, monitoring and small edits.",
    ],
    [
      /call|meet|book/i,
      "Open Start a project and choose the discovery call link.",
    ],
    [
      /website|business|portfolio/i,
      "Business websites start at $500 for up to five pages. Which pages do you need?",
    ],
  ];
  return (
    entries.find(([pattern]) => pattern.test(question))?.[1] ||
    "Websites start at $500, stores at $1,500 and web apps at $2,000. Use Start a project for a quote."
  );
}
ask.onclick = () => assistant.showModal();
chatForm.onsubmit = async (e) => {
  e.preventDefault();
  const question = document.getElementById("query").value.trim();
  const button = chatForm.querySelector("button");
  button.disabled = true;
  answer.textContent = "Thinking…";
  try {
    if (!__AI__) throw Error();
    const r = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) throw Error();
    const result = await r.json();
    if (!result.answer) throw Error();
    answer.textContent = "AI · " + result.answer;
  } catch {
    answer.textContent = "Service guide · " + guide(question);
  } finally {
    button.disabled = false;
  }
};
