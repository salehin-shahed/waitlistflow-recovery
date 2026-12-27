# WaitlistFlow — Appointment Waitlist & No-Show Recovery

A cancelled appointment does not have to mean an empty chair. **WaitlistFlow** is a live, working dashboard that matches open slots to the people already waiting, scores every client for no-show risk, and writes the offer message for you.

Built by [FlowCraft Agency](https://flowcraftagency.webflow.io) as a sellable demo for clinics, salons, physio practices and any appointment-based small business.

## Live demo

Open `index.html` in any browser — or visit the GitHub Pages demo once published. No build step, no sign-up, works offline after first load.

## What it does

- **Smart slot matching** — enter the service, date and time of a slot that just opened; WaitlistFlow ranks the top 3 people waiting by service fit, preferred time window, flexibility, how long they have waited, and reliability. Every match explains *why* in plain words.
- **No-show risk score (0–100)** — calculated automatically from past missed appointments, whether the client confirmed short-notice offers, flexibility, and wait length. High-risk clients are flagged so they get a confirmation nudge before they become empty slots.
- **Waitlist management** — add clients in seconds, search by name/phone/service, filter by service, status or risk band, and sort by longest waiting, risk, or appointment value.
- **Message draft generator** — slot offer, confirmation reminder, kind no-show recovery, and booking confirmation templates for both SMS (with character/segment count) and email (with subject line). One click to copy, paste into your usual app, send.
- **Revenue saved counter** — every recovered slot adds its value to the total, so the owner sees exactly what the waitlist earns back.
- **Activity log** — every offer, confirmation, removal and new join, timestamped.
- **Persistent demo data** — state is stored in `localStorage`, so refreshes keep your changes. One button resets the demo.

## Try the flow

1. Click **"A slot just opened"** (or scroll to the matching panel).
2. Pick a service, date and time — e.g. *Facial Treatment, tomorrow, 6:00 PM*.
3. Click **Find best match** and see who should get the offer first, and why.
4. Click **Offer this slot**, copy the ready-made SMS draft, then **Confirm booking** in the table to watch the revenue-saved counter move.

## Tech

Pure HTML, CSS and vanilla JavaScript — no frameworks, no dependencies, no network calls. Premium dark UI with a sky-blue (`#38BDF8`) accent, fully responsive from phone to desktop.

```
index.html      Page structure
css/style.css   All styling
js/app.js       Scoring, matching, drafts, rendering, localStorage
```

## Want this for your business?

WaitlistFlow is a demo of the kind of complete setup FlowCraft Agency builds for small businesses: a fast Webflow website, online booking or enquiry capture, local SEO, and an AI assistant trained on your own services and prices — so no enquiry, and no cancelled slot, ever silently disappears.

**Salehin Shahed** — Freelance Webflow Developer · Founder & CEO, FlowCraft Agency
