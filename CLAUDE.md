# CLAUDE.md — Club Task and Event Hub

Guidance for Claude Code sessions in this repository (IST 300 capstone).

## What this is

A web app for the members and officers of **one student club**. Members open one page, the **main hub**, to see the tasks assigned to them and the club's upcoming events. Officers create, edit, reassign, and delete tasks, manage events, and manage the club roster. The goal is to replace task and event information scattered across email and group chats (PRD §2, §4).

* Requirements (source of truth): `docs/02-prd.md`
* Project history, deferred and cut work, open items: `docs/backlog.md`
* The submission branch is `claude/practical-euler-lwkor2`. `main` holds only early planning documents.

## Stack and architecture (as built)

* Plain HTML, CSS, and JavaScript in `src/`. No framework, no build step, no runtime dependencies.
* Data is stored in the browser's **localStorage** (keys `clubHub.members`, `clubHub.tasks`, `clubHub.events`, `clubHub.currentMemberId`, `clubHub.lastMemberId`) through `src/js/storage.js`.
* `scripts/serve.js` is a small static server using only Node's built-in modules. It serves `src/` at `http://localhost:8000` (`PORT` overrides the port).
* There is **no backend, database, hosting, or authentication**. The Supabase/PostgreSQL and Vercel plan in `docs/03-architecture.md` §1–§10 and `docs/decisions/0001-backend-stack.md` was **never built**; it was replaced by `docs/decisions/0002-localstorage-for-mvp.md`. Architecture §0 describes what exists now.
* No environment variables or secrets are required. The optional `PORT` environment variable overrides the default port. `.env.example` contains comments only and exists for the course setup step `cp .env.example .env`; the app does not read `.env`.

## Repository layout

```
src/index.html            Main hub: "Viewing as", My Tasks, Upcoming Events
src/officer-tasks.html    Officer task management
src/officer-events.html   Officer event management
src/officer-roster.html   Officer roster management
src/css/styles.css        Shared styling
src/js/dates.js           Local "today", due dates, overdue, event dates, ordering
src/js/storage.js         localStorage access, demo data, data rules
src/js/validation.js      Form validation for tasks, events, members
src/js/current-user.js    "Viewing as" demo user (not authentication)
src/js/hub.js             Main hub page
src/js/officer-*.js       One script per officer page
scripts/serve.js          Static server for npm start and the browser tests
tests/*.test.js           Unit tests (node:test)
e2e/*.spec.js             Browser tests (Playwright); shared helpers in e2e/helpers.js
playwright.config.js      Chromium, port 8123, America/New_York time zone
docs/                     PRD, architecture, decisions, test plan, backlog, milestone records
```

`docs/d08-*.md` and `docs/d11-*.md` are historical records of older versions of the app. Do not update them to match current code.

## Commands

Requires Node.js 22 or newer.

```bash
npm ci                            # installs the browser-test tool only (@playwright/test)
npm start                         # app at http://localhost:8000
npm test                          # unit tests (69)
npx playwright install chromium   # first time only, for browser tests
npm run test:e2e                  # browser tests (81 runs); starts its own server on port 8123
```

* `npm run test:e2e` needs port 8123 to be free (`reuseExistingServer: false`).
* The `ExperimentalWarning: The MockTimers API...` line in `npm test` output is expected.
* Test counts above are from the last recorded run (`docs/test-plan.md` §2). Report the counts you actually observe.

## Scope (PRD §7–§8)

**Must Have, all built:** Story 1 View Assigned Tasks; 2 View Task Due Dates; 3 View Upcoming Club Events; 4 View Tasks and Events Together; 7 Assign Tasks; 9 Mark Task Complete; 10 Edit, Reassign, or Delete Tasks; 11 Manage Club Events; 12 Manage Club Roster.

**Deferred, not built:** Story 5 Task Reminders; 6 Event Reminders; 8 Assignment Notifications.

**Won't Have this semester:** see PRD §8 (for example integrations, multiple clubs, recurring events, multiple assignees, due times, real-time updates).

## localStorage limitations

* Data exists only in one browser on one computer; it is not shared between people or devices. Clearing site data erases it.
* **"Viewing as" is a demo picker, not authentication.** Anyone can choose any member, including an officer. "Officers only" and "only your own tasks" are enforced by page code, not a server, and can be bypassed with browser developer tools.
* Demo data is fake and its dates are relative to the day it is created.

## Code conventions (follow the existing code)

* Browser scripts are plain scripts with global functions, loaded by `<script>` tags in this order: `dates.js`, `storage.js`, `validation.js` (officer pages), `current-user.js`, then the page script. No ES modules, `import`, or bundler.
* Put data rules in `storage.js`, form validation in `validation.js`, and date logic in `dates.js`; page scripts call them.
* Render user-entered text with `textContent`, not `innerHTML`.
* Officer pages re-check the current member's role before every change. Mark complete re-checks the saved task's assignee.
* Deleting a task, event, or member uses `window.confirm`.
* Dates are `"YYYY-MM-DD"` text. "Today" is the browser's local date from `dates.js`, never a UTC date.
* Comments cite the PRD story or section a rule comes from.

## Test conventions

* Unit tests load the **real** `src/js` files into a `vm` sandbox with an in-memory localStorage. Do not copy app code into tests. Tests that depend on "today" set their own time zone and freeze the clock.
* Browser tests import `test` and `expect` from `e2e/helpers.js`, which fails any test whose page throws an uncaught error. Each test starts with empty localStorage.
* Test names start with their ID (for example `TK-1`, `EE-5`, `RS-C`; the due-date tests in `tests/dates.test.js` are named `A` to `I`). `docs/test-plan.md` lists the ID prefixes and maps every acceptance criterion to tests; keep that mapping current when tests change.

## Constraints

Without explicit approval from the user, do not:

* add a backend, database, Supabase, or any network calls;
* add real authentication or login;
* deploy or add hosting configuration;
* build deferred or Won't Have features (Stories 5, 6, 8; PRD §8);
* add runtime dependencies or a build step;
* change the PRD's acceptance criteria, or weaken a test to make it pass;
* commit, push, merge into `main`, or open a pull request.

## How to work here

1. Read the relevant PRD section and the files you will change before editing.
2. Make the smallest change that meets the request, and preserve existing behavior.
3. Run `npm test`, and also `npm run test:e2e` when pages or shared scripts change. Report the actual results, including failures and their output.
4. Never mark a manual check as passed unless a person performed it and recorded what they saw. Manual checks in `docs/test-plan.md` §9 are `NOT RUN` until then.
5. Label evidence accurately: automated results, manual results, and assumptions are separate things.
6. Show diffs and wait for approval before committing or pushing.
