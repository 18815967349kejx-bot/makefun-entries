# Devpost submission draft — Syntax Hacks 2026 (NOT submitted)

Copy-paste material for the submission form. Fill in the live link and
video link once they exist. Do not submit without CEO approval.

- **Project name:** ShipBy
- **Tagline:** Turn a hackathon deadline into a backwards plan you can actually finish.
- **Live link:** TODO (GitHub Pages or other static host)
- **Code link:** TODO (public repo, this folder)
- **Video:** TODO (max 3 minutes, strongly recommended)

## Inspiration

Student builders miss deadlines for two boring reasons: time-zone
confusion (the deadline is in US Eastern, the team is not) and no
backwards plan, so the README, deployment, demo video and submission
form all pile into the final hour.

## What it does

ShipBy shows a live countdown to your deadline in local time, Beijing
time and US Eastern, then schedules your remaining tasks backwards from
the deadline minus a safety buffer. Each task gets a start-by window,
overdue starts are flagged, and a feasibility check compares the
remaining work with the focused hours you can do per day. You can export
a Markdown checklist, a calendar (.ics) file, or a shareable link that
encodes the whole plan. No account, no server — data stays in the browser.

## How we built it

One self-contained HTML file, no dependencies. The scheduling core is a
few pure functions (backwards scheduling, feasibility assessment,
Markdown/ICS export) that are unit-tested in Node by extracting the exact
code block that ships in the page.

## Challenges

Getting the deadline instant right across zones (17:00 EST = 22:00 UTC =
06:00 next day in Beijing) and making the backwards schedule honest:
finished tasks take no time, the buffer is protected, and the app says
"this plan does not fit" instead of pretending.

## Accomplishments

A tool we can use for this very hackathon: the demo plan inside ShipBy
is the checklist for submitting ShipBy.

## What we learned

A deadline is not a plan. Working backwards from it, with a buffer,
turns panic into a schedule.

## What's next

Team plans with per-person capacity, reminder notifications, and
templates for common hackathon submission checklists.

## Built with

HTML, CSS, vanilla JavaScript. AI assistance was used during the build
window and is disclosed here and in the README, per the rules. No
third-party code or assets.
