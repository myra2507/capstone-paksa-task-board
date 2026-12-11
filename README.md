# Club Task and Event Hub

Club Task and Event Hub is a web app for the members and officers of **one student club** that shows each member their assigned tasks and the club's upcoming events on one **main hub** page, and lets officers manage tasks, events, and the club roster.

It is built with plain HTML, CSS, and JavaScript (no framework, no build step) and saves data in the browser's **localStorage**. This is the IST 300 capstone MVP; the requirements are in [`docs/02-prd.md`](docs/02-prd.md).

## What the MVP supports

**Every member (on the main hub, `index.html`)**

* **My Tasks** — only the tasks assigned to you. Tasks with due dates come first (earliest first), then tasks without a due date. Past-due tasks are labeled **Overdue**. A task without a due date shows "No due date".
* **Mark complete / Mark incomplete** — on your own tasks only. Completed tasks stay in the list, marked "Complete".
* **Upcoming Events** — every club event dated today or later, earliest first, with optional time, location, and description. Past events are hidden.
* Each section shows its own message when it is empty, and one empty section never hides the other.

**Officers only** (links appear on the hub when "Viewing as" is an officer)

* **Manage tasks** (`officer-tasks.html`) — see all club tasks; create a task with a required name and one assignee from the roster, plus an optional description and due date; edit, reassign, and delete tasks.
* **Manage events** (`officer-events.html`) — create, edit, and delete events. Title and date are required; time, location, and description are optional.
* **Manage roster** (`officer-roster.html`) — add members, edit names, set the role (Member or Officer), and remove members. A member who still has assigned tasks cannot be removed until those tasks are reassigned or deleted, and the club always keeps at least one officer.

## Requirements

* **[Git](https://git-scm.com/)**, to clone the repository.
* **[Node.js](https://nodejs.org/) 22 or newer** (includes `npm`). Together with Git, this is all you need to run the app and the unit tests.
* For the browser tests only: Playwright's Chromium browser, installed with one command (see below).
* Python is **not** required. (See "Other ways to run" if you prefer it.)

**No secrets, API keys, backend credentials, or environment variables are required to run this project.** The app does not load or read a `.env` file. The repository includes a comments-only `.env.example` so the setup step `cp .env.example .env` (below) succeeds.

Check your Node.js version before you start:

```bash
node -v
```

The version shown must be **22 or newer** (for example, `v22.x.x`). If it is older, install a newer Node.js before continuing.

## Get started

The MVP is on the branch **`claude/practical-euler-lwkor2`**. The repository's default branch, `main`, does **not** contain the app (only early planning documents), so clone that branch directly:

```bash
git clone --branch claude/practical-euler-lwkor2 --single-branch https://github.com/myra2507/capstone-paksa-task-board.git
```

```bash
cd capstone-paksa-task-board
```

```bash
cp .env.example .env
```

This creates `.env` from the template. No values need to be filled in: the app does not require secrets or environment variables, and it does not read `.env`. The `.env` file is listed in `.gitignore`, so it will not be committed.

```bash
npm ci
```

`npm ci` installs the exact versions recorded in `package-lock.json`. It installs only the development tool used by the browser tests (`@playwright/test`). The app itself has no dependencies.

### Start the app

```bash
npm start
```

Then open **<http://localhost:8000>** in a desktop browser. The terminal shows `Club Task and Event Hub running at http://localhost:8000`. Press `Ctrl+C` in the terminal to stop the server.

`npm start` runs `scripts/serve.js`, a small static file server (built only from Node's own modules) that serves the `src/` folder. To use a different port on macOS or Linux:

```bash
PORT=8123 npm start
```

### Run the tests

Unit tests (Node's built-in test runner; no browser, nothing to install):

```bash
npm test
```

Browser tests (Playwright, headless Chromium). The first time only, install Playwright's Chromium:

```bash
npx playwright install chromium
```

Then:

```bash
npm run test:e2e
```

The browser tests start their own copy of the server on port 8123, so you do not need to run `npm start` first. A line saying `ExperimentalWarning: The MockTimers API is an experimental feature` in the unit-test output is expected and is not a failure.

What each test checks, and which PRD acceptance criterion it covers, is listed in [`docs/test-plan.md`](docs/test-plan.md).

## Using the app

### "Viewing as" is a demo picker, not a login

There is **no login** in this MVP (PRD §11 allows a demo user selection instead). At the top of the main hub, choose a person in **"Viewing as"**:

* Choose a **Member** (Jordan or Sam) to see what a member sees.
* Choose an **Officer** (Avery or Morgan) to also see the **Officer: manage tasks / events / roster** links.

Your choice is remembered in this browser until you change it. **This is not authentication:** anyone can choose anyone, including an officer, and there are no passwords. The "Officers only" rules are checked by the page code, not by a server, so someone using the browser's developer tools could get around them. That is acceptable for a class demo with fake data only; it would not be acceptable for real club data.

A quick tour of the main flow (PRD §6):

1. Choose **Avery (Officer)** → **Officer: manage tasks** → create a task for **Sam** with a due date.
2. Go **Back to main hub** and choose **Sam (Member)**: the task is in My Tasks with its due date, and Upcoming Events is on the same page.
3. Click **Mark complete**.

### Demo data

The first time the app opens in a browser, it creates fake demo data:

* **Members:** Avery (Officer), Morgan (Officer), Jordan (Member), Sam (Member). Sam starts with no tasks, so you can see the empty My Tasks message.
* **Tasks:** five tasks, including one overdue task and one with no due date.
* **Events:** five events — one in the past (hidden from Upcoming Events), two **today** (one with a time, one without), and two in the future.

Demo due dates and event dates are set **relative to the day the demo data is created** (for example, "today", "3 days ago", "in 4 days"). They do not move after that. So if you come back on a later day, yesterday's "today" events will have become past events and will no longer appear in Upcoming Events. Reset the data (below) to get fresh demo dates.

### Reset to fresh demo data

The app keeps its data in these localStorage keys: `clubHub.members`, `clubHub.tasks`, `clubHub.events`, `clubHub.currentMemberId`, and `clubHub.lastMemberId`. To start over, delete them and refresh the page; the demo data is created again.

* **Chrome or Edge:** open DevTools (F12) → **Application** → **Local Storage** → `http://localhost:8000` → delete the keys that start with `clubHub.` → refresh.
* **Any browser:** open DevTools → **Console**, paste the line below, press Enter, then refresh:

```js
Object.keys(localStorage).filter((key) => key.startsWith("clubHub.")).forEach((key) => localStorage.removeItem(key));
```

Clearing the browser's site data for `localhost:8000` does the same thing.

### Limitations of localStorage

* Data is saved **only in the browser you are using, on that computer**. Other people, other browsers, and other devices do not see the same tasks, events, or roster.
* Data is tied to the address. `http://localhost:8000` and `http://localhost:8123` have separate data.
* Clearing site data erases every change.
* If saved data cannot be read (for example, it was edited by hand), that part is replaced with demo data and the page shows a notice.

## What this MVP does not include

* **No backend server and no database.** The original architecture planned Supabase (PostgreSQL); it is **not** set up or used. See [`docs/decisions/0002-localstorage-for-mvp.md`](docs/decisions/0002-localstorage-for-mvp.md).
* **No real authentication** — only the "Viewing as" demo picker.
* **No deployment.** The app runs locally with `npm start`; it is not hosted on Vercel or anywhere else.
* No reminders, notifications, calendar/email integration, multiple clubs, or other features the PRD defers (PRD §8, §12).

## Repository structure

```
src/                     The app (everything the browser loads)
  index.html               Main hub: "Viewing as", My Tasks, Upcoming Events
  officer-tasks.html       Officer task management
  officer-events.html      Officer event management
  officer-roster.html      Officer roster management
  css/styles.css           Shared styling
  js/storage.js            localStorage storage, demo data, and data rules
  js/validation.js         Form validation (tasks, events, members)
  js/dates.js              Local "today", due dates, overdue, event dates and order
  js/current-user.js       "Viewing as" demo user (not authentication)
  js/hub.js                Main hub page
  js/officer-tasks.js      Manage tasks page
  js/officer-events.js     Manage events page
  js/officer-roster.js     Manage roster page
scripts/serve.js         Static file server used by `npm start` and the browser tests
tests/                   Unit tests (`npm test`)
e2e/                     Browser tests (`npm run test:e2e`)
playwright.config.js     Browser test settings (Chromium, port 8123)
CLAUDE.md                Project instructions for Claude Code sessions
.env.example             Comments-only template for `cp .env.example .env` (no variables needed)
docs/                    Project documents
  01-concept-brief.md      Concept brief
  02-prd.md                Product requirements (source of truth for the MVP)
  03-architecture.md       Architecture: what is built and what was planned
  test-plan.md             Acceptance criteria → tests, results, limitations
  backlog.md               Project history, completed, deferred, and cut work, open items
  decisions/               Architecture decision records
  design/                  Architecture diagrams (original plan)
  d08-*.md, d11-*.md       Earlier milestone records (historical)
```

## Other ways to run

If you prefer Python 3, this serves the same `src/` folder without Node.js (the browser tests still need Node.js):

```bash
python3 -m http.server 8000 --directory src
```
