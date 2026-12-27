"use strict";

/* WaitlistFlow — appointment waitlist & no-show recovery demo.
   Plain JS, no dependencies. State persists in localStorage. */

var STORAGE_KEY = "waitlistflow-state-v1";
var BIZ_NAME = "Glow & Care Studio";

var SERVICES = [
  { name: "Dental Cleaning", price: 85, minutes: 45 },
  { name: "Haircut & Style", price: 55, minutes: 60 },
  { name: "Physio Session", price: 70, minutes: 45 },
  { name: "Facial Treatment", price: 95, minutes: 75 },
  { name: "Skin Consultation", price: 60, minutes: 30 },
  { name: "Nail Care", price: 40, minutes: 40 }
];

var WINDOW_LABELS = {
  any: "Any time",
  morning: "Morning (8–12)",
  afternoon: "Afternoon (12–5)",
  evening: "Evening (5–9)",
  weekend: "Weekend only"
};

var FLEX_LABELS = { high: "Very flexible", medium: "Somewhat flexible", low: "Fixed times" };

function daysAgo(n) {
  var d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

function seedState() {
  return {
    clients: [
      { id: "c1", name: "Ayesha Khan", phone: "+1 555 010 2233", service: "Facial Treatment", window: "evening", flex: "high", noShows: 0, confirmed: true, status: "waiting", joinedAt: daysAgo(9) },
      { id: "c2", name: "Marcus Lee", phone: "+1 555 014 8810", service: "Dental Cleaning", window: "morning", flex: "medium", noShows: 0, confirmed: true, status: "waiting", joinedAt: daysAgo(7) },
      { id: "c3", name: "Priya Nair", phone: "+1 555 019 4421", service: "Haircut & Style", window: "weekend", flex: "low", noShows: 1, confirmed: false, status: "waiting", joinedAt: daysAgo(6) },
      { id: "c4", name: "Tom Becker", phone: "+1 555 011 9034", service: "Physio Session", window: "any", flex: "high", noShows: 0, confirmed: true, status: "waiting", joinedAt: daysAgo(5) },
      { id: "c5", name: "Sofia Marino", phone: "+1 555 017 6650", service: "Skin Consultation", window: "afternoon", flex: "medium", noShows: 2, confirmed: false, status: "waiting", joinedAt: daysAgo(5) },
      { id: "c6", name: "Daniel Osei", phone: "+1 555 013 7712", service: "Dental Cleaning", window: "any", flex: "high", noShows: 0, confirmed: true, status: "offered", joinedAt: daysAgo(4) },
      { id: "c7", name: "Hana Yusuf", phone: "+1 555 015 3389", service: "Nail Care", window: "evening", flex: "medium", noShows: 0, confirmed: true, status: "waiting", joinedAt: daysAgo(3) },
      { id: "c8", name: "Lucas Meyer", phone: "+1 555 012 5547", service: "Haircut & Style", window: "any", flex: "high", noShows: 3, confirmed: false, status: "waiting", joinedAt: daysAgo(3) },
      { id: "c9", name: "Mei Chen", phone: "+1 555 018 2096", service: "Facial Treatment", window: "morning", flex: "medium", noShows: 0, confirmed: true, status: "waiting", joinedAt: daysAgo(2) },
      { id: "c10", name: "Omar Farouk", phone: "+1 555 016 4473", service: "Physio Session", window: "evening", flex: "low", noShows: 1, confirmed: true, status: "waiting", joinedAt: daysAgo(1) }
    ],
    recovered: 14,
    revenueSaved: 1020,
    activity: [
      { icon: "✓", tone: "green", text: "Daniel Osei was offered a Dental Cleaning slot and is deciding.", at: daysAgo(0) },
      { icon: "↺", tone: "", text: "A cancelled Facial Treatment was filled from the waitlist — $95 saved.", at: daysAgo(1) },
      { icon: "!", tone: "amber", text: "Lucas Meyer flagged high no-show risk (3 past misses). Confirmation nudge recommended.", at: daysAgo(1) },
      { icon: "+", tone: "", text: "Omar Farouk joined the waitlist for Physio Session.", at: daysAgo(1) }
    ]
  };
}

var state = loadState();
var channel = "sms";
var lastSlot = null;

function loadState() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.clients)) return parsed;
    }
  } catch (e) { /* fall through to seed */ }
  return seedState();
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
}

/* ---------- Scoring ---------- */

// No-show risk 0–100: past misses dominate, then unconfirmed offers,
// inflexibility, and a long silent wait.
function riskScore(client) {
  var score = 8;
  score += Math.min(client.noShows, 3) * 22;
  if (!client.confirmed) score += 14;
  if (client.flex === "low") score += 8;
  if (client.flex === "high") score -= 5;
  if (waitDays(client) >= 7) score += 6;
  return Math.max(2, Math.min(97, score));
}

function riskBand(score) {
  if (score >= 55) return "high";
  if (score >= 30) return "medium";
  return "low";
}

function waitDays(client) {
  var ms = Date.now() - new Date(client.joinedAt).getTime();
  return Math.max(0, Math.floor(ms / 86400000));
}

function servicePrice(name) {
  for (var i = 0; i < SERVICES.length; i++) {
    if (SERVICES[i].name === name) return SERVICES[i].price;
  }
  return 0;
}

function slotWindow(dateStr, timeStr) {
  var d = new Date(dateStr + "T" + timeStr);
  var day = d.getDay();
  if (day === 0 || day === 6) return "weekend";
  var h = d.getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

// Match score 0–100 for one client against one open slot, with reasons.
function matchScore(client, slot) {
  var score = 0;
  var why = [];

  if (client.service === slot.service) {
    score += 40;
    why.push("exact service match");
  } else {
    why.push("different service (" + client.service + ")");
  }

  var win = slotWindow(slot.date, slot.time);
  if (client.window === "any") {
    score += 22;
    why.push("open to any time");
  } else if (client.window === win) {
    score += 25;
    why.push("fits their " + WINDOW_LABELS[client.window].toLowerCase() + " preference");
  } else if (client.flex === "high") {
    score += 12;
    why.push("outside preferred time, but very flexible");
  } else {
    score += 2;
    why.push("outside their preferred time");
  }

  if (client.flex === "high") { score += 12; why.push("accepts short notice"); }
  else if (client.flex === "medium") { score += 7; }

  var waited = waitDays(client);
  score += Math.min(waited, 10);
  if (waited >= 3) why.push("waiting " + waited + " days");

  var risk = riskScore(client);
  score += Math.round((100 - risk) / 10);
  if (riskBand(risk) === "low") why.push("reliable — low no-show risk");
  if (riskBand(risk) === "high") why.push("high no-show risk — confirm first");

  if (client.confirmed) score += 3;

  return { score: Math.min(100, score), why: why };
}

/* ---------- Helpers ---------- */

function $(id) { return document.getElementById(id); }

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function money(n) { return "$" + Number(n).toLocaleString("en-US"); }

function firstName(name) { return String(name).trim().split(/\s+/)[0]; }

function prettySlot(slot) {
  var d = new Date(slot.date + "T" + slot.time);
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) +
    " at " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function logActivity(icon, tone, text) {
  state.activity.unshift({ icon: icon, tone: tone, text: text, at: new Date().toISOString() });
  state.activity = state.activity.slice(0, 30);
}

var toastTimer = null;
function toast(msg) {
  var el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.classList.remove("show"); }, 3400);
}

function findClient(id) {
  for (var i = 0; i < state.clients.length; i++) {
    if (state.clients[i].id === id) return state.clients[i];
  }
  return null;
}

/* ---------- Rendering ---------- */

function renderStats() {
  var waiting = state.clients.filter(function (c) { return c.status !== "confirmed"; });
  var highRisk = waiting.filter(function (c) { return riskBand(riskScore(c)) === "high"; });
  var avgWait = waiting.length
    ? waiting.reduce(function (sum, c) { return sum + waitDays(c); }, 0) / waiting.length
    : 0;

  $("statWaiting").textContent = waiting.length;
  $("statWaitingNote").textContent = "across " + SERVICES.length + " services";
  $("statRecovered").textContent = state.recovered;
  $("statRevenue").textContent = money(state.revenueSaved);
  $("statRisk").textContent = highRisk.length;
  $("statAvgWait").textContent = (Math.round(avgWait * 10) / 10) + "d";
  $("waitlistCount").textContent = waiting.length + " waiting";
}

function visibleClients() {
  var q = $("searchInput").value.trim().toLowerCase();
  var svc = $("filterService").value;
  var status = $("filterStatus").value;
  var risk = $("filterRisk").value;
  var sort = $("sortSelect").value;

  var list = state.clients.filter(function (c) {
    if (svc !== "all" && c.service !== svc) return false;
    if (status !== "all" && c.status !== status) return false;
    if (risk !== "all" && riskBand(riskScore(c)) !== risk) return false;
    if (q) {
      var hay = (c.name + " " + c.phone + " " + c.service).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });

  list.sort(function (a, b) {
    if (sort === "risk-high") return riskScore(b) - riskScore(a);
    if (sort === "risk-low") return riskScore(a) - riskScore(b);
    if (sort === "value") return servicePrice(b.service) - servicePrice(a.service);
    return new Date(a.joinedAt) - new Date(b.joinedAt);
  });
  return list;
}

function renderTable() {
  var list = visibleClients();
  var body = $("waitlistBody");
  $("emptyState").hidden = list.length > 0;

  body.innerHTML = list.map(function (c) {
    var risk = riskScore(c);
    var band = riskBand(risk);
    var waited = waitDays(c);
    var statusLabel = c.status === "offered" ? "Offered a slot"
      : c.status === "confirmed" ? "Confirmed" : "Waiting";
    return "<tr>" +
      "<td><span class=\"client-name\">" + esc(c.name) + "</span>" +
        "<span class=\"client-sub\" style=\"display:block\">" + esc(c.phone || "No phone") +
        (c.noShows ? " · " + c.noShows + " past no-show" + (c.noShows > 1 ? "s" : "") : " · always shows up") +
        "</span></td>" +
      "<td>" + esc(c.service) + "<span class=\"client-sub\" style=\"display:block\">" + money(servicePrice(c.service)) + "</span></td>" +
      "<td>" + esc(WINDOW_LABELS[c.window]) + "<span class=\"client-sub\" style=\"display:block\">" + esc(FLEX_LABELS[c.flex]) + "</span></td>" +
      "<td>" + (waited === 0 ? "Today" : waited + " day" + (waited > 1 ? "s" : "")) + "</td>" +
      "<td><div class=\"risk risk-" + band + "\"><div class=\"risk-bar\"><div class=\"risk-fill\" style=\"width:" + risk + "%\"></div></div>" +
        "<span class=\"risk-num\">" + risk + "</span></div></td>" +
      "<td><span class=\"badge badge-" + c.status + "\">" + statusLabel + "</span></td>" +
      "<td><div class=\"row-actions\">" +
        "<button class=\"btn btn-outline btn-sm\" type=\"button\" data-action=\"message\" data-id=\"" + c.id + "\">Message</button>" +
        (c.status === "offered"
          ? "<button class=\"btn btn-primary btn-sm\" type=\"button\" data-action=\"confirm\" data-id=\"" + c.id + "\">Confirm booking</button>"
          : "<button class=\"btn btn-outline btn-sm\" type=\"button\" data-action=\"offer\" data-id=\"" + c.id + "\">Offer slot</button>") +
        "<button class=\"btn btn-danger btn-sm\" type=\"button\" data-action=\"remove\" data-id=\"" + c.id + "\">Remove</button>" +
      "</div></td>" +
    "</tr>";
  }).join("");
}

function renderActivity() {
  $("activityList").innerHTML = state.activity.map(function (a) {
    var when = new Date(a.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) +
      ", " + new Date(a.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    return "<li><span class=\"act-icon " + esc(a.tone) + "\">" + esc(a.icon) + "</span>" +
      "<span>" + esc(a.text) + "<span class=\"act-time\">" + when + "</span></span></li>";
  }).join("");
}

function renderMsgClients(keepId) {
  var sel = $("msgClient");
  var current = keepId || sel.value;
  sel.innerHTML = state.clients.map(function (c) {
    return "<option value=\"" + c.id + "\">" + esc(c.name) + " — " + esc(c.service) + "</option>";
  }).join("");
  if (current && findClient(current)) sel.value = current;
}

function renderAll() {
  renderStats();
  renderTable();
  renderActivity();
  renderMsgClients();
  renderDraft();
  saveState();
}

/* ---------- Message drafts ---------- */

function draftText(client, template) {
  var name = firstName(client.name);
  var slotText = lastSlot ? prettySlot(lastSlot) : "tomorrow at 10:00 AM";
  var slotService = lastSlot ? lastSlot.service : client.service;
  var staff = lastSlot && lastSlot.staff !== "Any staff member" ? " with " + lastSlot.staff : "";

  var bodies = {
    offer: "Hi " + name + ", good news from " + BIZ_NAME + " — a " + slotService +
      " slot just opened up on " + slotText + staff + ". You are at the top of our waitlist, " +
      "so we wanted to offer it to you first. Reply YES and we will book it for you right away. " +
      "If the time does not work, no problem — you keep your place on the list.",
    reminder: "Hi " + name + ", this is " + BIZ_NAME + " confirming your " + client.service +
      " appointment. Please reply YES to confirm, or let us know if you need to reschedule — " +
      "giving us a little notice helps someone on our waitlist take the slot. Thank you!",
    recovery: "Hi " + name + ", we missed you at " + BIZ_NAME + " today and hope everything is OK. " +
      "Life happens — would you like us to rebook your " + client.service + "? " +
      "Reply with a day that suits you and we will find the best time, no judgement and no fee this time.",
    confirmed: "Hi " + name + ", you are booked in at " + BIZ_NAME + " for " + slotService +
      " on " + slotText + staff + ". Please arrive 5 minutes early. " +
      "Need to change anything? Just reply to this message and we will sort it out."
  };

  var body = bodies[template] || bodies.offer;
  if (channel === "email") {
    var subjects = {
      offer: "A " + slotService + " slot just opened for you",
      reminder: "Confirming your " + client.service + " appointment",
      recovery: "We missed you — shall we rebook?",
      confirmed: "You are booked: " + slotService + ", " + slotText
    };
    return "Subject: " + subjects[template] + "\n\n" + body +
      "\n\nWarm regards,\nThe " + BIZ_NAME + " team";
  }
  return body;
}

function renderDraft() {
  var client = findClient($("msgClient").value) || state.clients[0];
  if (!client) {
    $("msgDraft").value = "";
    $("msgMeta").textContent = "Add a client to generate a draft";
    return;
  }
  var text = draftText(client, $("msgTemplate").value);
  $("msgDraft").value = text;
  if (channel === "sms") {
    var segments = Math.max(1, Math.ceil(text.length / 160));
    $("msgMeta").textContent = text.length + " characters · " + segments + " SMS segment" + (segments > 1 ? "s" : "");
  } else {
    $("msgMeta").textContent = text.length + " characters · email";
  }
}

/* ---------- Slot matching ---------- */

function runMatch(slot) {
  lastSlot = slot;
  var candidates = state.clients
    .filter(function (c) { return c.status === "waiting"; })
    .map(function (c) {
      var m = matchScore(c, slot);
      return { client: c, score: m.score, why: m.why };
    })
    .sort(function (a, b) { return b.score - a.score; })
    .slice(0, 3);

  var box = $("matchResults");
  if (!candidates.length) {
    box.innerHTML = "<p class=\"match-note\">Nobody is waiting right now. Add clients to the waitlist and matches will appear here instantly.</p>";
    return;
  }

  box.innerHTML = "<p class=\"match-note\">Best matches for <strong>" + esc(slot.service) + "</strong>, " +
    esc(prettySlot(slot)) + ":</p>" +
    candidates.map(function (r, i) {
      var c = r.client;
      return "<article class=\"match" + (i === 0 ? " best" : "") + "\">" +
        "<div class=\"match-head\"><strong>" + (i === 0 ? "★ " : "") + esc(c.name) + "</strong>" +
        "<span class=\"match-score\">" + r.score + "<small>match score</small></span></div>" +
        "<p class=\"match-why\">" + esc(r.why.join(" · ")) + ".</p>" +
        "<div class=\"match-actions\">" +
          "<button class=\"btn btn-primary btn-sm\" type=\"button\" data-action=\"send-offer\" data-id=\"" + c.id + "\">Offer this slot</button>" +
          "<button class=\"btn btn-outline btn-sm\" type=\"button\" data-action=\"message\" data-id=\"" + c.id + "\">Draft message</button>" +
        "</div></article>";
    }).join("");

  renderDraft();
}

/* ---------- Actions ---------- */

function offerSlot(client) {
  client.status = "offered";
  var slotText = lastSlot ? prettySlot(lastSlot) : "the next open slot";
  logActivity("✉", "amber", client.name + " was offered " + (lastSlot ? lastSlot.service : client.service) + " — " + slotText + ".");
  renderAll();
  toast("Offer sent to " + client.name + " — draft is ready below.");
  selectForMessage(client.id, "offer");
}

function confirmBooking(client) {
  var value = lastSlot && lastSlot.service === client.service ? Number(lastSlot.value) || servicePrice(client.service)
    : servicePrice(client.service);
  state.clients = state.clients.filter(function (c) { return c.id !== client.id; });
  state.recovered += 1;
  state.revenueSaved += value;
  logActivity("✓", "green", client.name + " confirmed " + client.service + " — slot recovered, " + money(value) + " saved.");
  renderAll();
  toast(client.name + " booked in. " + money(value) + " of revenue saved.");
}

function removeClient(client) {
  state.clients = state.clients.filter(function (c) { return c.id !== client.id; });
  logActivity("–", "red", client.name + " was removed from the waitlist.");
  renderAll();
  toast(client.name + " removed from the waitlist.");
}

function selectForMessage(id, template) {
  renderMsgClients(id);
  if (template) $("msgTemplate").value = template;
  renderDraft();
  $("msgTitle").scrollIntoView({ behavior: "smooth", block: "center" });
}

document.addEventListener("click", function (event) {
  var btn = event.target.closest("[data-action]");
  if (!btn) return;
  var client = findClient(btn.getAttribute("data-id"));
  if (!client) return;
  var action = btn.getAttribute("data-action");
  if (action === "message") selectForMessage(client.id, client.status === "offered" ? "offer" : "reminder");
  if (action === "offer") {
    $("slotService").value = client.service;
    $("slotValue").value = servicePrice(client.service);
    $("slotPanel").scrollIntoView({ behavior: "smooth", block: "center" });
    toast("Set the open slot time, then find the best match.");
  }
  if (action === "send-offer") offerSlot(client);
  if (action === "confirm") confirmBooking(client);
  if (action === "remove") removeClient(client);
});

/* ---------- Forms & controls ---------- */

function fillServiceSelects() {
  var options = SERVICES.map(function (s) {
    return "<option value=\"" + esc(s.name) + "\">" + esc(s.name) + " · " + money(s.price) + " · " + s.minutes + " min</option>";
  }).join("");
  $("slotService").innerHTML = options;
  $("addService").innerHTML = options;
  $("filterService").innerHTML = "<option value=\"all\">All services</option>" +
    SERVICES.map(function (s) { return "<option value=\"" + esc(s.name) + "\">" + esc(s.name) + "</option>"; }).join("");
}

function initSlotDefaults() {
  var tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  $("slotDate").value = tomorrow.toISOString().slice(0, 10);
  $("slotTime").value = "10:00";
  $("slotValue").value = servicePrice($("slotService").value);
}

$("slotService").addEventListener("change", function () {
  $("slotValue").value = servicePrice(this.value);
});

$("slotForm").addEventListener("submit", function (event) {
  event.preventDefault();
  runMatch({
    service: $("slotService").value,
    date: $("slotDate").value,
    time: $("slotTime").value,
    staff: $("slotStaff").value,
    value: Number($("slotValue").value) || 0
  });
});

$("addForm").addEventListener("submit", function (event) {
  event.preventDefault();
  var name = $("addName").value.trim();
  if (!name) return;
  var client = {
    id: "c" + Date.now().toString(36),
    name: name,
    phone: $("addPhone").value.trim(),
    service: $("addService").value,
    window: $("addWindow").value,
    flex: $("addFlex").value,
    noShows: Number($("addNoShows").value),
    confirmed: $("addConfirmed").checked,
    status: "waiting",
    joinedAt: new Date().toISOString()
  };
  state.clients.push(client);
  logActivity("+", "", name + " joined the waitlist for " + client.service +
    " (no-show risk " + riskScore(client) + ").");
  renderAll();
  $("addMsg").textContent = name + " added — no-show risk score " + riskScore(client) +
    " (" + riskBand(riskScore(client)) + ").";
  event.target.reset();
  toast(name + " added to the waitlist.");
});

["searchInput", "filterService", "filterStatus", "filterRisk", "sortSelect"].forEach(function (id) {
  $(id).addEventListener("input", renderTable);
  $(id).addEventListener("change", renderTable);
});

$("msgClient").addEventListener("change", renderDraft);
$("msgTemplate").addEventListener("change", renderDraft);

$("channelSms").addEventListener("click", function () { setChannel("sms"); });
$("channelEmail").addEventListener("click", function () { setChannel("email"); });
function setChannel(next) {
  channel = next;
  $("channelSms").classList.toggle("active", next === "sms");
  $("channelEmail").classList.toggle("active", next === "email");
  renderDraft();
}

$("copyBtn").addEventListener("click", function () {
  var text = $("msgDraft").value;
  function done() {
    $("copyMsg").textContent = "Draft copied — paste it into your SMS or email app.";
    toast("Message draft copied.");
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(); });
  } else {
    fallbackCopy();
  }
  function fallbackCopy() {
    $("msgDraft").removeAttribute("readonly");
    $("msgDraft").select();
    try { document.execCommand("copy"); } catch (e) { /* manual copy */ }
    $("msgDraft").setAttribute("readonly", "");
    done();
  }
});

$("resetBtn").addEventListener("click", function () {
  state = seedState();
  lastSlot = null;
  $("matchResults").innerHTML = "";
  renderAll();
  toast("Demo data reset.");
});

/* ---------- Init ---------- */

$("todayLabel").textContent = new Date().toLocaleDateString("en-GB", {
  weekday: "long", day: "numeric", month: "long", year: "numeric"
});
fillServiceSelects();
initSlotDefaults();
renderAll();
