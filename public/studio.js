(() => {
  const by = (id) => document.getElementById(id);
  const categories = [
    "All projects",
    "Web & mobile",
    "AI & data",
    "Automation",
    "Cloud & DevOps",
    "Websites",
  ];
  const money = (n) =>
    "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const number = (name, min, max, value) => ({ name, min, max, value });
  const choice = (name, ...items) => ({ name, items });
  const projects = [];
  function project(
    name,
    groups,
    style,
    summary,
    context,
    features,
    stack,
    task,
    fields,
    simulate,
  ) {
    projects.push({
      name,
      groups,
      style,
      summary,
      context,
      features: features.split("|"),
      stack: stack.split("|"),
      task,
      fields,
      simulate,
    });
  }
  project(
    "Rideway",
    "13",
    "map",
    "Cab booking with fare estimates, vehicle selection and driver dispatch.",
    "An airport transfer desk needs to quote a trip before assigning a driver. Change the destination and group size to see which car fits.",
    "Show the pick-up point and destination on a mobile map.|Match seats to the party and itemise the fare before checkout.|Send the driver and guest the same trip reference after confirmation.",
    "Mobile app|Maps|FastAPI|PostgreSQL",
    "Estimate a ride",
    [
      choice(
        "From Palm Haven to",
        "Airport Terminal 2",
        "Marina Pier",
        "Old Town",
      ),
      number("Passengers", 1, 6, 2),
    ],
    (i, n) => {
      const miles = [14, 4, 8][i],
        van = n > 4,
        rate = van ? 2 : 1.5;
      return [
        money(3 + miles * rate) + " · " + (van ? "Van" : "Sedan"),
        miles + " mi × " + money(rate) + " + $3 pickup",
        van ? "6 seats · pickup in 8 min" : "4 seats · pickup in 3 min",
        "Preview driver match",
      ];
    },
  );
  project(
    "LeadPilot AI",
    "23",
    "chat",
    "A sales assistant that qualifies enquiries and drafts the next question.",
    "A busy studio receives enquiries with different budgets and deadlines. Route them to the right queue before anyone schedules a call.",
    "Collect intent and budget from the conversation.|Suggest a response and explain its priority.|Require approval before sending or creating a deal.",
    "AI integration|CRM|FastAPI",
    "Route a new lead",
    [
      choice("Project", "Booking platform", "Online store", "Landing page"),
      number("Budget in USD", 50, 50000, 2500),
      choice("Start date", "This month", "Later", "Unknown"),
    ],
    (i, b, t) => {
      const fit = b >= [2000, 1500, 500][i];
      return [
        !fit ? "Review scope" : t === 0 ? "Priority lead" : "Discovery queue",
        !fit
          ? "Budget is below the sample starting price."
          : "Budget fits the selected service.",
        !fit
          ? "Which one feature is essential for your first release?"
          : t === 2
            ? "When would you like to launch?"
            : [
                "How do guests check availability today?",
                "How many products do you sell?",
                "What should visitors do first?",
              ][i],
        "Approve sample draft",
      ];
    },
  );
  project(
    "Lumen SaaS",
    "12",
    "chart",
    "Subscription analytics for founders tracking growth and cancellations.",
    "A founder wants to know whether new subscriptions cover lost accounts. Model next month’s recurring revenue with a starting base of 240 customers.",
    "Track paid accounts by billing period.|Separate new subscriptions from cancellations.|Give finance and account managers different access levels.",
    "React|Python|Stripe|SQL",
    "Model next month",
    [
      number("New accounts", 0, 500, 36),
      number("Cancellations", 0, 240, 8),
      number("Monthly price in USD", 1, 500, 49),
    ],
    (n, l, p) => [
      money((240 + n - l) * p) + " MRR",
      240 +
        n -
        l +
        " active accounts · " +
        ((l / 240) * 100).toFixed(1) +
        "% churn",
      money((n - l) * p) + " change at the selected price.",
      "Preview report",
    ],
  );
  project(
    "Parcel Path",
    "13",
    "parcel",
    "Shipment tracking with delivery estimates and automatic delay alerts.",
    "Customers should know when a parcel is late before they have to call support. Change the carrier scan to see the tracking update.",
    "Combine carrier events into one shipment timeline.|Recalculate arrival and flag missed promises.|Prepare an update for the customer and dispatch team.",
    "Webhooks|FastAPI|Redis",
    "Track shipment PX-402",
    [
      choice("Latest scan", "At sorting hub", "Out for delivery", "Delivered"),
      number("Delay in minutes", 0, 240, 50),
    ],
    (s, d) => {
      const time = 14 * 60 + 30 + d;
      return [
        s === 2
          ? "Delivered"
          : (s ? "Local courier" : "Sorting hub") +
            " · " +
            Math.floor(time / 60) +
            ":" +
            String(time % 60).padStart(2, "0"),
        s === 2 ? "Delivery scan received." : "Promised by 15:00 local time.",
        s === 2
          ? "Archive the tracking record."
          : d > 30
            ? "Delay detected. Draft a revised arrival message."
            : "On schedule. No alert required.",
        "Preview timeline",
      ];
    },
  );
  project(
    "Gather",
    "1",
    "social",
    "A social platform for photo posts, community feeds and private groups.",
    "An outdoor community wants members to share trips with the right audience. Choose a photo and decide who can see the post.",
    "Create a profile and follow other members.|Share posts publicly or inside a group.|Route reported content to a moderator.",
    "Mobile app|PostgreSQL|Object storage",
    "Compose a photo post",
    [
      choice(
        "Photo story",
        "Alpine sunrise",
        "A day on the coast",
        "City architecture",
      ),
      choice("Visibility", "Everyone", "Hiking group", "Only me"),
    ],
    (i, a) => [
      ["Alpine sunrise", "A day on the coast", "City architecture"][i],
      ["Public feed", "Group members only", "Private draft"][a],
      [
        "Visible on the discovery page.",
        "Only 18 group members can view this post.",
        "Hidden from followers and search.",
      ][a],
      "Preview post",
      [6, 2, 0][i],
    ],
  );
  project(
    "Release Room",
    "43",
    "terminal",
    "A deployment pipeline that checks tests and errors before rollout.",
    "A release manager needs a safe way to ship a new API. Test how a failed build or rising error rate changes the rollout.",
    "Build a container and run automated tests.|Send a small share of traffic to the new version.|Pause or roll back when the error rate crosses a limit.",
    "Docker|CI/CD|Kubernetes",
    "Run a release check",
    [
      choice("Automated tests", "Passed", "Failed"),
      number("Canary error rate (%)", 0, 100, 3),
    ],
    (t, e) => [
      t ? "Build blocked" : e > 2 ? "Rollback to v2.3" : "Approve v2.4",
      t ? "Tests failed before rollout." : "Canary threshold is 2%.",
      t
        ? "Keep production unchanged."
        : e > 2
          ? "Restore the last healthy version and alert the on-call engineer."
          : "Ready for a staged rollout.",
      "Run simulation",
    ],
  );
  project(
    "Role Radar",
    "12",
    "jobs",
    "A job finder that ranks openings by skill, location and work preference.",
    "Candidates want a shortlist they can act on. Filter a sample board and see why each role fits.",
    "Collect roles from approved job feeds.|Deduplicate listings and rank matching skills.|Track applications and prepare a daily digest.",
    "Python|Search|PostgreSQL",
    "Find a matching role",
    [
      choice("Skill", "Python", "React", "SQL"),
      choice("Work preference", "Remote", "On-site"),
    ],
    (s, m) => [
      [
        "API engineer",
        "Platform engineer",
        "Frontend engineer",
        "Product engineer",
        "Analytics engineer",
        "Data engineer",
      ][s * 2 + m],
      m ? "On-site · Bengaluru" : "Remote · India",
      "Sample match on both skill and work arrangement.",
      "Save sample role",
    ],
  );
  project(
    "Payline",
    "13",
    "pay",
    "Payment links, instalments and receipts for service businesses.",
    "A freelancer collects a deposit before work begins. Choose how much to collect and inspect the remaining balance.",
    "Split an invoice into deposit and final payment.|Create a hosted checkout with a payment provider.|Reconcile verified webhooks before issuing a receipt.",
    "Payment API|Webhooks|SQL",
    "Split a sample invoice",
    [
      number("Invoice in USD", 1, 100000, 1200),
      number("Deposit (%)", 1, 100, 30),
    ],
    (v, p) => [
      money((v * p) / 100) + " due now",
      money((v * (100 - p)) / 100) + " remaining",
      "A receipt is issued only after payment confirmation.",
      "Preview checkout",
    ],
  );
  project(
    "Stockroom",
    "13",
    "shelf",
    "Warehouse picking, stock reservations and automatic replenishment.",
    "Two sales channels share one warehouse. Check availability after accounting for units already promised to other customers.",
    "Locate inventory by aisle and bin.|Reserve available units before picking.|Flag backorders and replenish bins below the safety level.",
    "Barcode scanning|FastAPI|SQL",
    "Plan a pick list",
    [
      choice("Product", "Audio headset", "Charging cable", "Travel case"),
      number("Units requested", 1, 300, 18),
    ],
    (i, n) => {
      const available = [42, 106, 13][i] - [12, 25, 6][i],
        left = Math.max(0, available - n);
      return [
        "Pick " + Math.min(available, n) + " · " + ["A-04", "B-12", "C-09"][i],
        left + " available after picking.",
        n > available
          ? n - available + " on backorder."
          : left < 15
            ? "Below the 15-unit reorder point."
            : "No reorder needed.",
        "Preview pick ticket",
      ];
    },
  );
  project(
    "Invoice Lens",
    "23",
    "files",
    "Invoice extraction and mismatch checks before a bill reaches finance.",
    "An accounts team needs to spot disputed totals without retyping every line. Test a sample extraction against an approved purchase order.",
    "Read invoice numbers and totals using OCR.|Match extracted items against purchase orders.|Hold mismatches for a named reviewer.",
    "OCR|Python|Approval queue",
    "Check an invoice",
    [
      choice(
        "Sample document",
        "INV-104 · $850",
        "INV-105 · $920",
        "INV-106 · $850, blurred",
      ),
      number("Approved amount in USD", 1, 50000, 850),
    ],
    (i, v) => {
      const diff = [850, 920, 850][i] - v;
      return [
        i === 2
          ? "Check scanned total"
          : diff
            ? "Amount mismatch"
            : "Ready for approval",
        "Difference of " + money(Math.abs(diff)) + ".",
        i === 2
          ? "Low confidence. Verify the original document."
          : diff
            ? "Hold payment and request a corrected invoice."
            : "Matched to the purchase order.",
        "Preview finance queue",
      ];
    },
  );
  project(
    "Pulse Monitor",
    "42",
    "signal",
    "Server monitoring that groups errors and flags unusual latency.",
    "Operators need to distinguish a brief traffic spike from a persistent slowdown. Compare response times to an observed baseline.",
    "Collect latency, errors and request volume.|Group related alerts by affected service.|Attach the latest deployment and runbook to the incident.",
    "GCP|Metrics|Python",
    "Check API health",
    [
      number("Baseline latency (ms)", 10, 3000, 120),
      number("Current latency (ms)", 10, 10000, 440),
      number("Minutes sustained", 1, 60, 7),
    ],
    (b, c, m) => [
      c >= b * 2
        ? m >= 5
          ? "Open incident"
          : "Watch closely"
        : "Within limits",
      (c / b).toFixed(1) + "× baseline for " + m + " min.",
      "Escalate after five minutes at twice normal latency.",
      "Preview incident log",
    ],
  );
  project(
    "Concierge AI",
    "23",
    "chat",
    "A hotel chatbot that answers policy questions and knows when to ask staff.",
    "Front desk teams often receive the same questions from guests. Try a policy lookup and a request that needs a person.",
    "Retrieve hotel policies from a maintained knowledge base.|Show the source alongside each answer.|Escalate special requests with conversation context.",
    "Retrieval|Chat UI|Help desk",
    "Ask the front desk",
    [
      choice(
        "Guest question",
        "When can I check in?",
        "Is breakfast included?",
        "Can I bring my dog?",
      ),
      choice("Room", "Garden suite", "Pool villa"),
    ],
    (q, r) => [
      q === 2 ? "Ask the front desk" : "Suggested answer",
      q === 0
        ? "Check-in starts at 3 pm."
        : q === 1
          ? r
            ? "Breakfast for two is included."
            : "Breakfast is $18 per guest."
          : "I’ll need the property team to confirm pet arrangements.",
      q === 2 ? "No approved policy found." : "Source · Sample guest handbook",
      "Preview chat reply",
    ],
  );
  project(
    "Demand Desk",
    "2",
    "chart",
    "A stock forecast that turns recent sales into a purchase suggestion.",
    "A buyer wants enough inventory for the next delivery window. Compare two demand patterns using a weighted average.",
    "Import SKU-level sales history.|Give recent weeks more weight than older ones.|Calculate replenishment using supplier lead time.",
    "Python|Data modelling|SQL",
    "Forecast replenishment",
    [
      choice(
        "Weekly units, oldest first",
        "40, 50, 65",
        "90, 70, 55",
        "60, 61, 59",
      ),
      number("Weeks to restock", 1, 8, 2),
      number("Stock on hand", 0, 1000, 48),
    ],
    (i, w, s) => {
      const rate = [
        [40, 50, 65],
        [90, 70, 55],
        [60, 61, 59],
      ][i].reduce((a, b, j) => a + b * [0.2, 0.3, 0.5][j], 0);
      return [
        "Order " + Math.max(0, Math.ceil(rate * w) - s) + " units",
        rate.toFixed(1) + " units per week forecast.",
        "Weights of 20%, 30% and 50% applied to the last three weeks.",
        "Create sample purchase order",
      ];
    },
  );
  project(
    "Inbox Flow",
    "23",
    "files",
    "Support ticket classification with routing and escalation rules.",
    "Route urgent support requests to the right team before a queue grows. The example uses keyword rules to simulate classification.",
    "Label incoming support conversations.|Combine customer impact and issue type to suggest priority.|Prepare a handoff with a response target.",
    "Email integration|Text classification|Queues",
    "Classify a message",
    [
      choice(
        "Example message",
        "Charged twice for one order",
        "Cannot sign in",
        "Change my delivery address",
      ),
      choice("Affected users", "One", "Several customers"),
    ],
    (i, a) => [
      ["Billing", "Account support", "Dispatch"][i],
      a
        ? "High priority · review in 15 minutes"
        : "Standard · review within four hours",
      "Matched phrase: " + ["charged twice", "sign in", "delivery address"][i],
      "Preview ticket",
    ],
  );
  project(
    "Stay Match",
    "2",
    "photo",
    "A hotel recommendation tool balancing budget, party size and amenities.",
    "Help guests compare rooms without opening several tabs. The demo filters unsuitable rooms before ranking matches.",
    "Apply hard limits on price and occupancy.|Explain amenities and why a room was selected.|Send the choice into a reservation flow.",
    "Recommendation rules|Booking API",
    "Find a room",
    [
      number("Nightly budget in USD", 50, 800, 290),
      number("Guests", 1, 6, 3),
      choice("Preference", "Lowest price", "Private pool"),
    ],
    (b, n, p) => {
      let rooms = [
        ["Garden suite", 140, 2],
        ["Pool villa", 260, 3],
        ["Beach house", 360, 4],
      ].filter((a) => a[1] <= b && a[2] >= n);
      let best = (p && rooms.find((a) => a[1] === 260)) || rooms[0];
      return best
        ? [
            best[0],
            money(best[1]) + " per night · sleeps " + best[2],
            p && best[1] !== 260
              ? "No private pool in budget. Showing the cheapest fit."
              : "Fits your party and budget.",
            "Preview recommendation",
            2,
          ]
        : [
            "No room fits",
            "Try a larger budget or split the group.",
            "The largest room sleeps four.",
            "Check options",
          ];
    },
  );
  project(
    "FlowMedic",
    "43",
    "terminal",
    "A data pipeline assistant that prepares recovery steps for approval.",
    "A failed data job can block morning reports. Inspect a sample failure and decide whether to retry or ask an engineer.",
    "Collect task logs and check upstream dependencies.|Recommend a recovery path with the supporting evidence.|Require a human decision before retrying a failed task.",
    "Airflow|Python|Approvals",
    "Diagnose a pipeline",
    [
      choice(
        "Failure",
        "API timeout",
        "Schema changed",
        "Upstream file missing",
      ),
      choice("Operator decision", "Hold", "Approve safe retry"),
    ],
    (i, a) => [
      i ? "Retry blocked" : a ? "Retry staged" : "Approval needed",
      [
        "Temporary network timeout.",
        "Expected column is missing.",
        "Source file has not arrived.",
      ][i],
      [
        "Retry once with backoff.",
        "Review the upstream schema before resuming.",
        "Wait for the file sensor.",
      ][i],
      "Preview runbook",
    ],
  );
  project(
    "Cloud Scale",
    "43",
    "signal",
    "Server capacity planning and automatic scaling for traffic peaks.",
    "Size a web service for a busy launch using measured throughput and spare capacity. Change demand to see how many replicas are needed.",
    "Benchmark requests per replica.|Keep a safety margin for unexpected spikes.|Scale within a cost ceiling and alert on overflow.",
    "Docker|Kubernetes|Monitoring",
    "Plan server capacity",
    [
      number("Requests per second", 1, 50000, 750),
      number("Capacity per replica", 10, 2000, 200),
    ],
    (r, c) => {
      const count = Math.max(2, Math.ceil(r / (c * 0.7)));
      return [
        count + " replicas",
        "Target utilisation · 70%",
        "At least two instances stay available. " +
          (count > 12
            ? "Above the sample limit of 12. Review capacity."
            : "Within the configured limit."),
        "Preview scaling plan",
      ];
    },
  );
  project(
    "Renewal Desk",
    "3",
    "pay",
    "Subscription reminders and failed-payment recovery for SaaS teams.",
    "Protect access for customers whose payment briefly fails. Model the next action from the payment status and elapsed time.",
    "Check subscription webhooks for duplicate events.|Schedule reminders and a grace period.|Cancel pending notices as soon as payment clears.",
    "Webhooks|Celery|Redis",
    "Simulate billing recovery",
    [
      choice("Payment status", "Failed", "Paid", "Cancelled"),
      number("Days since renewal", 0, 30, 3),
    ],
    (s, d) => [
      s === 1
        ? "Clear reminders"
        : s === 2
          ? "Stop renewal"
          : d < 3
            ? "Gentle reminder"
            : d < 7
              ? "Retry notice"
              : "Account review",
      s === 0
        ? Math.max(0, 7 - d) + " days of grace left."
        : "No retry needed.",
      s
        ? "Pending messages removed."
        : "Use a secure hosted payment update link.",
      "Preview billing event",
    ],
  );
  project(
    "Review Signals",
    "2",
    "social",
    "Customer feedback analysis that groups recurring service issues.",
    "A property manager wants a quick way to prioritise improvements. Compare tagged feedback from three locations.",
    "Group review text by service theme.|Compare issue counts between properties.|Send relevant examples to the responsible manager.",
    "Text analytics|Python|Reporting",
    "Analyse feedback",
    [
      choice("Property", "Beach lodge", "City suites", "Hill retreat"),
      choice("Report period", "This week", "Last week"),
    ],
    (i, p) => {
      let a = [
          [8, 4, 2],
          [4, 9, 1],
          [3, 1, 7],
        ][i],
        b = p ? [3, 6, 4] : a;
      return [
        ["Check-in delays", "Room cleanliness", "Wi-Fi reliability"][
          b.indexOf(Math.max(...b))
        ],
        Math.max(...b) +
          " of " +
          b.reduce((x, y) => x + y) +
          " tagged comments.",
        "Based on sample tags for check-in, cleaning and connectivity.",
        "Preview feedback report",
      ];
    },
  );
  project(
    "Dispatch Loop",
    "13",
    "parcel",
    "Automated delivery assignments using capacity and route distance.",
    "Dispatchers need a courier who can handle the parcel and reach pickup quickly. Filter by load first, then select the closest driver.",
    "Check available payload and active shift.|Rank qualifying vehicles by pickup distance.|Prepare a dispatch ticket and fallback queue.",
    "Maps|Routing|Event queue",
    "Assign a delivery",
    [
      number("Parcel weight (kg)", 1, 100, 15),
      choice("Nearest van", "Available", "Busy"),
    ],
    (w, b) => {
      let v = [
        ["Bike", 4, 1],
        ["Van", 30, 3],
        ["Truck", 80, 7],
      ].find((a) => a[1] >= w && !(b && a[0] === "Van"));
      return v
        ? [
            v[0] + " · " + v[2] + " km away",
            v[1] + " kg capacity",
            "Nearest available match for " + w + " kg.",
            "Preview dispatch",
          ]
        : [
            "Manual assignment",
            "No suitable vehicle.",
            "Split the load or arrange a larger truck.",
            "Preview exception",
          ];
    },
  );
  const tickets = [
    [
      "Billing",
      "invoice charge charged twice refund duplicate payment credit card plan billing",
    ],
    [
      "Account access",
      "login sign password reset link locked account verification email access",
    ],
    [
      "Shipping",
      "order delivery parcel delayed shipment tracking package address courier",
    ],
  ];
  function classify(message) {
    const tokenize = (s) => [
      ...new Set(s.toLowerCase().match(/[a-z]+/g) || []),
    ];
    const query = tokenize(message);
    const scores = tickets
      .map(([label, example]) => {
        const tokens = tokenize(example),
          overlap = query.filter((w) => tokens.includes(w));
        return {
          label,
          overlap,
          score:
            overlap.length /
            Math.sqrt(Math.max(1, query.length) * tokens.length),
        };
      })
      .sort((a, b) => b.score - a.score);
    const top = scores[0],
      uncertain = top.score < 0.08 || top.score - scores[1].score < 0.04;
    return [
      uncertain ? "Human review" : top.label,
      uncertain
        ? "No clear match across the three queues."
        : "Closest example · " + top.overlap.join(", "),
      "Cosine similarity compares the words in your message with three labelled examples for billing, support and shipping.",
      "Show method",
    ];
  }
  project(
    "Message Match",
    "23",
    "chat",
    "A text classifier that finds the closest support queue for a message you write.",
    "Try typing “my package is delayed” or “reset my password”. A local similarity model matches the message against three example tickets. Leave out personal data.",
    "Compare new tickets with labelled examples.|Show which words support a routing decision.|Let staff review uncertain or mixed requests.",
    "Text vectors|Cosine similarity|Local inference",
    "Route a message",
    [{ name: "Sample ticket", text: "I was charged twice for my order" }],
    classify,
  );
  project(
    "Shift Planner",
    "23",
    "chart",
    "A staffing estimate based on order volume and historical packing time.",
    "A fulfilment manager needs to plan a shift before orders arrive. The demo fits a line to five sample days of warehouse data.",
    "Learn a relationship between daily orders and total labour hours.|Estimate staff for a selected shift length.|Show capacity assumptions for a supervisor to review.",
    "Linear regression|Operations analytics",
    "Predict staffing",
    [
      number("Expected orders", 50, 500, 310),
      number("Hours per shift", 3, 10, 8),
    ],
    (n, h) => {
      const samples = [
        [50, 6],
        [150, 16],
        [250, 23],
        [350, 33],
        [500, 45],
      ];
      const avg = (k) => samples.reduce((a, b) => a + b[k], 0) / samples.length;
      const x = avg(0),
        y = avg(1);
      const slope =
        samples.reduce((a, [i, j]) => a + (i - x) * (j - y), 0) /
        samples.reduce((a, [i]) => a + (i - x) ** 2, 0);
      const hours = y + slope * (n - x);
      return [
        Math.ceil(hours / h) + " staff needed",
        hours.toFixed(1) + " estimated labour hours.",
        "Five sample shifts give a fitted rate of " +
          (slope * 60).toFixed(1) +
          " minutes per extra order. Excludes breaks and individual differences.",
        "Explain estimate",
      ];
    },
  );

  const scenes = {
    map: ["Rideway", "Airport Terminal 2", "Palm Haven Resort", "3 min", "$24"],
    parcel: [
      "Parcel Path",
      "On the way",
      "Sorting hub → Marina",
      "14:30",
      "PX-402",
    ],
    chat: [
      "LeadPilot",
      "Can I book a demo?",
      "Of course. Which day works best?",
      "Today",
      "Tomorrow",
    ],
    chart: ["Lumen", "Recurring revenue", "$13,132", "+11.7%", "Subscriptions"],
    social: [
      "Gather",
      "Morning in the Alps",
      "Zermatt, Switzerland",
      "128",
      "24",
    ],
    terminal: ["Release Room", "Production", "v2.4.0", "Build", "Deploy"],
    jobs: [
      "Role Radar",
      "Python engineer",
      "Remote · Full time",
      "API engineer",
      "Platform engineer",
    ],
    pay: ["Payline", "Invoice payment", "$1,200.00", "Deposit", "Receipt"],
    shelf: [
      "Stockroom",
      "Inventory",
      "Aisle A · 04",
      "42 units",
      "12 reserved",
    ],
    files: [
      "Invoice Lens",
      "Invoice #104",
      "Total · $850",
      "Matched",
      "Review",
    ],
    signal: ["Pulse", "API latency", "440 ms", "Incident", "Open log"],
    photo: [
      "Stay Match",
      "Pool villa",
      "Private pool · 3 guests",
      "$260",
      "Book",
    ],
  };
  const overrides = {
    "Message Match": [
      "Message Match",
      "My delivery is late",
      "Route to shipping",
      "Confirm",
      "Review",
    ],
    "Shift Planner": [
      "Shift Planner",
      "Shift forecast",
      "4 staff",
      "8h shift",
      "Orders",
    ],
    "Concierge AI": [
      "Concierge AI",
      "When is check-in?",
      "From 3 pm. Need an early arrival?",
      "Yes, please",
      "No, thanks",
    ],
    "Demand Desk": [
      "Demand Desk",
      "Weekly forecast",
      "55.5 units",
      "SKU 01",
      "Sales history",
    ],
    FlowMedic: ["FlowMedic", "Run recovery", "DAG 027", "Logs", "Approve"],
    "Cloud Scale": [
      "Cloud Scale",
      "Replicas",
      "6 active",
      "70% target",
      "Scale",
    ],
    "Inbox Flow": [
      "Inbox Flow",
      "Ticket #104",
      "Billing · Duplicate charge",
      "Routed",
      "Review",
    ],
    "Renewal Desk": [
      "Renewal Desk",
      "Subscription",
      "$49.00",
      "Pending",
      "Retry",
    ],
    "Review Signals": [
      "Review Signals",
      "Beach lodge",
      "Check-in feedback",
      "8",
      "14",
    ],
    "Dispatch Loop": [
      "Dispatch Loop",
      "Pickup assigned",
      "Nearest van · 30 kg",
      "3 km",
      "Ready",
    ],
  };
  function scene(p) {
    const [brand, a, b, c, d] = overrides[p.name] || scenes[p.style];
    const header =
      '<span class="miniTop"><b>' + brand + "</b><span>•••</span></span>";
    let html = "";
    if (["map", "parcel"].includes(p.style))
      html =
        '<span class="atlas">' +
        document.querySelector(".street").innerHTML +
        '</span><span class="mapPanel">' +
        header +
        "<strong>" +
        a +
        "</strong>" +
        b +
        '<span class="pill">' +
        c +
        "　·　" +
        d +
        "</span></span>";
    if (p.style === "chat")
      html =
        header +
        '<span class="bubble">' +
        a +
        '</span><span class="bubble bot">' +
        b +
        '</span><span class="answer">' +
        c +
        "　 ·　 " +
        d +
        "</span>";
    if (["chart", "signal"].includes(p.style))
      html =
        header +
        a +
        "<strong>" +
        b +
        " <sub>" +
        c +
        '</sub></strong><svg viewBox="0 0 250 66" width="100%" aria-hidden="true"><path stroke="currentColor" opacity=".13" d="M0 10H250M0 34H250M0 58H250"/><path fill="none" stroke="currentColor" stroke-width="2.8" d="' +
        (p.style === "chart"
          ? "M0 56L20 44L38 47L66 35L84 41L98 38L116 23L138 32L163 16L188 20L205 14L223 18L250 3"
          : "M0 50H38L45 36L51 55L58 47L90 49L101 41L114 53L125 4L134 57L146 35L161 45L185 47L192 31L201 51L230 49L250 46") +
        '"/></svg>';
    if (["social", "photo"].includes(p.style))
      html =
        '<img loading="lazy" alt="" src="work' +
        (p.name === "Gather" ? 6 : 2) +
        '.webp"><span class="post">' +
        header +
        "<strong>" +
        a +
        "</strong>" +
        b +
        '<span class="pill">' +
        (p.style === "social"
          ? "♡ " + c + "　 ·　 " + d + " replies"
          : c + " / night") +
        "</span></span>";
    if (p.style === "terminal")
      html =
        header +
        '<span class="mono">$ ' +
        (brand === "FlowMedic" ? "inspect pipeline" : "deploy --canary") +
        "</span><strong>" +
        a +
        "　" +
        b +
        '</strong><span class="steps"><b>✓ ' +
        c +
        "</b>——<b>✓ Test</b>——<b>" +
        d +
        "</b></span>";
    if (p.style === "jobs")
      html =
        header +
        "<strong>" +
        a +
        "</strong>" +
        b +
        '<span class="tableLine">' +
        c +
        '　　＋</span><span class="tableLine">' +
        d +
        "　　＋</span>";
    if (p.style === "pay")
      html =
        header +
        '<span class="credit">' +
        a +
        "<strong>" +
        b +
        "</strong>••••　 0451　　 ◯◯</span>";
    if (p.style === "shelf" || p.style === "files")
      html =
        header +
        "<strong>" +
        a +
        '</strong><span class="tableLine">' +
        b +
        '</span><span class="tableLine">' +
        c +
        "　　 " +
        d +
        '</span><span class="scan"></span>';
    return (
      '<span aria-hidden="true" class="scene ' +
      p.style +
      '"><span class="screen">' +
      html +
      "</span></span>"
    );
  }
  const list = by("projects"),
    panel = by("product"),
    content = by("project-body");
  let category = 0,
    expanded = false,
    previous = "";
  function enquire(name) {
    const field = document.querySelector("#request textarea");
    const prompt = "I’m interested in a project like " + name + ". ";
    if (
      !field.value.trim() ||
      field.value === previous ||
      field.value === field.dataset.draft
    )
      field.value = field.dataset.draft = previous = prompt;
    start("Custom web app");
  }
  function openProject(p) {
    content.innerHTML =
      '<div class="project-info"><div class="eyeline">Interactive concept</div><h2 id="project-title">' +
      p.name +
      "</h2><p>" +
      p.context +
      "</p><h3>What I can build</h3><ul>" +
      p.features.map((t) => "<li>" + t + "</li>").join("") +
      '</ul><div class="stack">' +
      p.stack.map((t) => "<span>" + t + "</span>").join("") +
      '</div><button class="btn orange" id="outlineProject">Build something similar →</button></div><div class="workbench">' +
      scene(p) +
      "<h3>" +
      p.task +
      '</h3><form id="simulate">' +
      p.fields
        .map(
          (f) =>
            "<label>" +
            f.name +
            (f.text
              ? '<input type="text" maxlength="180" required value="' +
                f.text +
                '">'
              : f.items
                ? "<select>" +
                  f.items.map((x) => "<option>" + x + "</option>").join("") +
                  "</select>"
                : '<input required type="number" min="' +
                  f.min +
                  '" max="' +
                  f.max +
                  '" value="' +
                  f.value +
                  '">') +
            "</label>",
        )
        .join("") +
      '<div id="out" role="status"></div><button class="btn" type="submit" id="runDemo"></button></form><small>Browser demo using sample data. No external AI calls, charges, messages or account changes.</small></div>';
    const form = by("simulate"),
      out = by("out"),
      button = by("runDemo");
    function update(done = false) {
      if (!form.checkValidity()) {
        out.textContent = "Enter a whole number within the allowed range.";
        button.disabled = true;
        return;
      }
      const values = [...form.querySelectorAll("input,select")].map((x) =>
        x.tagName === "SELECT"
          ? x.selectedIndex
          : x.type === "text"
            ? x.value
            : x.valueAsNumber,
      );
      const [headline, line, explanation, label, pic] = p.simulate(...values);
      button.disabled = false;
      button.textContent = done ? "Reset demo ↺" : label;
      out.replaceChildren();
      if (done && pic !== undefined) {
        let img = new Image();
        img.src = "work" + pic + ".webp";
        img.alt = "Selected sample photo";
        out.append(img);
      }
      for (const [i, text] of [
        headline,
        line,
        done ? explanation : "",
      ].entries()) {
        if (text) {
          const el = document.createElement(i ? "span" : "strong");
          el.textContent = text;
          out.append(el);
        }
      }
      form.dataset.done = String(done);
      if (done) {
        const follow = document.createElement("button");
        follow.type = "button";
        follow.className = "link";
        follow.textContent = "Discuss this project →";
        follow.onclick = () => by("outlineProject").click();
        out.append(follow);
        out.scrollIntoView({ block: "nearest" });
      }
    }
    form.oninput = () => update();
    form.onsubmit = (e) => {
      e.preventDefault();
      const reset = form.dataset.done === "true";
      if (reset) form.reset();
      update(!reset);
    };
    by("outlineProject").onclick = () => {
      panel.close();
      enquire(p.name);
    };
    update();
    panel.showModal();
    panel.scrollTop = 0;
  }
  function render() {
    const items = projects.filter(
      (p) => !category || p.groups.includes(String(category)),
    );
    const all = category === 0,
      showSites = all || category === 5;
    by("sites").hidden = !showSites;
    list.hidden = category === 5;
    by("expand").hidden = !all;
    by("expand").textContent = expanded
      ? "Show fewer projects"
      : "View all " + items.length + " product demos ↓";
    by("expand").setAttribute("aria-expanded", expanded);
    by("categories")
      .querySelectorAll("button")
      .forEach((b, i) => b.setAttribute("aria-pressed", i === category));
    if (category === 5 && by("more").getAttribute("aria-expanded") === "false")
      by("more").click();
    list.replaceChildren();
    for (const p of items.slice(0, all && !expanded ? 6 : items.length)) {
      const card = document.createElement("button");
      card.className = "case";
      card.innerHTML =
        scene(p) +
        '<span class="miniLabel">' +
        categories[Number(p.groups[0])] +
        '</span><span class="row"><strong>' +
        p.name +
        '</strong><b>Try demo →</b></span><span class="intro">' +
        p.summary +
        "</span>";
      card.onclick = () => openProject(p);
      list.append(card);
    }
  }
  categories.forEach((name, i) => {
    const btn = document.createElement("button");
    btn.textContent = name;
    btn.onclick = () => {
      category = i;
      expanded = false;
      render();
    };
    by("categories").append(btn);
  });
  by("expand").onclick = () => {
    expanded = !expanded;
    render();
    if (!expanded) by("work").scrollIntoView();
  };
  by("ride").onclick = () => openProject(projects[0]);
  document.querySelectorAll("[data-start]:not([data-topic])").forEach((b) =>
    b.addEventListener("click", () => {
      const f = document.querySelector("#request textarea");
      if (f.value === previous || f.value === f.dataset.draft) f.value = "";
    }),
  );
  by("suite").onclick = () => document.querySelectorAll(".tile")[2].click();
  document
    .querySelectorAll("[data-topic]")
    .forEach((b) => (b.onclick = () => enquire(b.dataset.topic)));
  const descriptions = [
    "Architects can present a full project with location, materials and design notes, then invite a consultation.",
    "Customers choose a quantity and see their basket total. A production store can connect stock levels, shipping and hosted checkout.",
    "Guests compare rooms, select dates and preview extras. A live build can sync availability with a property management system.",
    "Guests choose a pizza and extras. A connected kitchen dashboard can receive orders and update pickup times.",
    "New patients can compare treatments and request a preferred date before the practice confirms availability.",
    "Members compare plans and add coaching. A live portal can manage renewals and class capacity.",
    "Groups choose a route and estimate the cost per party. Guide schedules and equipment requests can share one dashboard.",
    "Guests choose a service and request a visit. Staff can manage availability by stylist and automate reminders.",
    "Potential clients can estimate consultation costs and request a private intake call.",
    "Learners can estimate tuition for their group. A connected portal can track enrolment and course progress.",
    "Couples can explore coverage options for a preferred date. A private proofing gallery can follow the event.",
    "Drivers can compare rates by vehicle and rental duration. A live build can check fleet availability and manage deposits.",
  ];
  document.querySelectorAll(".tile").forEach((tile, i) => {
    const open = tile.onclick;
    const title = tile.querySelector(".row");
    const caption = document.createElement("span");
    caption.className = "siteCaption";
    caption.textContent = [
      "Explore a residential project and its materials.",
      "Choose a quantity and update the shopping bag.",
      "Compare rooms, dates and optional extras.",
      "Build a pizza order and preview the total.",
      "Compare treatment fees and request a visit.",
      "Choose a membership length and coaching plan.",
      "Plan a guided hike and calculate group costs.",
      "Choose a service and plan a salon visit.",
      "Estimate legal consultation fees by the hour.",
      "Compare courses and tuition for a group.",
      "Explore photo packages for a wedding date.",
      "Compare vehicles, rental days and extras.",
    ][i];
    title.after(caption);
    tile.onclick = () => {
      open.call(tile);
      const intro = document.createElement("p");
      intro.className = "scope";
      intro.textContent = descriptions[i];
      by("sample").querySelector("h2").after(intro);
      by("similar").onclick = () => {
        by("example").close();
        const f = document.querySelector("#request textarea");
        if (
          !f.value.trim() ||
          f.value === previous ||
          f.value === f.dataset.draft
        )
          f.value =
            f.dataset.draft =
            previous =
              "I like the " +
              tile.querySelector(".pic b").textContent +
              " demo. ";
        start(i === 1 ? "Online store" : "Business website");
      };
    };
  });
  render();
})();
