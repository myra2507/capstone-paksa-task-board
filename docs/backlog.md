# Backlog — Club Task and Event Hub

This backlog records how the project developed, what is done, what was deferred or cut, and what is still open. It covers the branch `claude/practical-euler-lwkor2` up to commit `dde05ff`.

**How to read it**

* Every historical statement points to a commit, a document in this repository, or a PRD section. Short commit hashes can be opened on GitHub or with `git show <hash>`.
* Dates are the commit dates recorded by Git. Commits authored as "Claude" are recorded in UTC, so a commit dated 2026-12-11 (UTC) may have been made on the evening of 2026-12-10 in Eastern time.
* Status words: **Done** (built and covered by automated tests), **Deferred** (planned for later, not built), **Cut** (planned, then dropped or replaced), **Won't Have** (excluded by the PRD this semester), **Open** (still to do).

---

## 1. How the project developed

### 1.1 Concept: "Task Board" (Sep 2026)

The project began as **Task Board**, a concept for the PSA e-board: put task deadlines and assignments in one place so action items stop getting lost in the group chat. The brief named its biggest unknown as whether the e-board would actually use it instead of the group chat.

* Evidence: `5754fde` (2026-09-06), [`01-concept-brief.md`](01-concept-brief.md).

### 1.2 Requirements: the Club Task and Event Hub PRD (Sep 2026)

The PRD widened the idea from tasks only to **tasks and upcoming club events** for club members and officers, renamed it **Club Task and Event Hub**, and based it on an interview with a student club member (PRD §4). The PRD was written and then revised the same day:

| Version | Must Have | Should Have | Evidence |
|---|---|---|---|
| First PRD | View assigned tasks, see due dates, see upcoming events, see tasks and events together, assign tasks to members (5 items) | Task reminders, event reminders, new-assignment notifications (Stories 5, 6, 8) | `fc4640c` (2026-09-27) |
| Revised PRD (current) | Stories 1, 2, 3, 4, 7, 9, 10, 11, 12, adding mark complete, edit/reassign/delete tasks, event management, and roster management | None. Stories 5, 6, 8 moved to **Deferred Stories** | `0fc4ddd` (2026-09-27) |

The revision also expanded **Won't Have This Semester** (for example multiple clubs, recurring events, multiple assignees, due times, real-time updates), expanded the data rules and break tests, and added a section of open questions. The PRD has not changed since `0fc4ddd`; it is the source of truth for the MVP.

### 1.3 Architecture plan: Supabase and Vercel (CP-M3, Oct 2026)

The first technical plan was a plain HTML/CSS/JS site hosted on **Vercel**, with a **Supabase** (PostgreSQL) backend reached through `supabase-js`, and a "Viewing as" demo picker instead of login. Decision record 0001 chose Supabase over Firebase, mainly for foreign keys, date-only columns, and database-enforced rules.

* Evidence: `06d9c68` (2026-10-11) added [`03-architecture.md`](03-architecture.md), [`decisions/0001-backend-stack.md`](decisions/0001-backend-stack.md), and [`design/architecture-diagram.md`](design/architecture-diagram.md).
* Rework: `9b47aef` (2026-10-11) reshaped the documents to the course rubric: 0001 condensed to a five-line decision record, the full Supabase vs Firebase comparison moved into architecture §10, and every diagram box labeled with the PRD story it serves.

### 1.4 First code: task CRUD prototype (D08, Oct 2026)

The first working code built task **Create, Read, Update, and Delete** only: the main hub with "Viewing as" and My Tasks (own tasks only, due dates, Overdue label, Mark complete / Mark incomplete), and an officer page to create, edit, reassign, and delete tasks. Events and roster management were explicitly not part of D08.

* **Storage choice:** tasks and a fixed demo roster were stored in the browser's `localStorage` as a **temporary** stand-in. Supabase was recorded as **deferred**, not dropped, and the architecture documents were left unchanged.
* **Checks:** 36 checks (15 happy-path, 21 unexpected-action). Automated Playwright results and manual results were recorded separately. Manual totals: 2 passed (R6, R2), 34 `NOT RUN`, with four partial observations recorded but not counted as passes.
* **Hardest verb:** Update, concluded from the test evidence.
* **Directed AI use:** the log records instructions that changed Claude's proposed plan (use the browser's `confirm()` for deletion, no reset button, report automated and manual results separately, never weaken a check to make it pass, no commit before review) and corrections made during the build.
* Evidence: `8e24df4` and `1430f19` (2026-10-27), [`d08-crud-checks.md`](d08-crud-checks.md), [`d08-discovery-log.md`](d08-discovery-log.md). `1430f19` also corrected the check counts stated in the previous commit message (21 unexpected-action checks, not 22).

### 1.5 Due-date tests (D11, Nov 2026)

Automated unit tests A–I were added for Story 2 and the date rules in `js/dates.js` (ordering, overdue, calendar-date display, local "today"), using Node's built-in test runner with no dependencies. The tests load the real app file; no app code was changed.

* **Break-and-restore experiment:** "today" was deliberately changed to the UTC date. Only test I failed, as predicted (8 passed, 1 failed), and the file was restored (9 passed). This showed the tests catch a bug that would mark tasks due today as Overdue on evenings in Eastern time.
* **Manual page checks** P1–P6 were written and are all recorded as `NOT RUN`.
* Evidence: `2decf33` (2026-11-17), [`d11-dates-checks.md`](d11-dates-checks.md), `tests/dates.test.js`.

### 1.6 Complete MVP (CP-M4, Nov 2026)

CP-M4 finished the Must Have stories and made the project clonable and testable from the README:

* **New features:** Upcoming Events on the hub (Stories 3 and 4), officer event management (Story 11), and officer roster management (Story 12). A member with tasks cannot be removed, the club always keeps at least one officer, and removed member ids are never reused.
* **Restructuring:** the app moved into `src/`, and a dependency-free Node server (`scripts/serve.js`, `npm start`) replaced running `python3 -m http.server` from the repository root.
* **Hardening:** officer pages re-check the role before every change; Mark complete re-checks the saved assignee; each storage key loads separately so one unreadable key never wipes the others.
* **Tests:** 69 unit tests (`npm test`) and 81 browser tests (`npm run test:e2e`, Playwright with Chromium as a dev dependency only), including the full PRD §6 workflow (WF-1). [`test-plan.md`](test-plan.md) maps every Must Have acceptance criterion to tests and records deliberate-break results.
* **Decision change:** decision record 0002 replaced Supabase with `localStorage` for the MVP (see section 2). The architecture, diagram, and 0001 were marked as the original plan; the D08 and D11 records were marked historical.
* Evidence: `475c83a` (2026-11-29), [`decisions/0002-localstorage-for-mvp.md`](decisions/0002-localstorage-for-mvp.md), [`test-plan.md`](test-plan.md), [`03-architecture.md`](03-architecture.md) §0.

### 1.7 README setup improvements (D12, Dec 2026)

The README setup was made clearer: Git listed as a prerequisite, a `node -v` check for Node.js 22 or newer, a statement that no secrets are required, and `npm ci` instead of `npm install`.

* Evidence: `0e525a6` (2026-12-01), `README.md`.

### 1.8 Final-submission environment setup (Dec 2026)

A comments-only `.env.example` was added so the required `cp .env.example .env` step succeeds, `.env` was added to `.gitignore`, and the README gained that setup step and a one-sentence description of the app. The app does not read `.env`.

* Evidence: `c0ca888` (2026-12-11 UTC), `.env.example`, `.gitignore`, `README.md`.

### 1.9 Backlog and project instructions (Dec 2026)

This backlog was added, and then a root-level `CLAUDE.md` with project-specific instructions for Claude Code sessions (what is built, commands, scope, code and test conventions, and what needs the user's approval). Neither changed the app or the tests.

* Evidence: `b9dfb79` (2026-12-11 UTC), `docs/backlog.md`; `dde05ff` (2026-12-11 UTC), `CLAUDE.md`.

---

## 2. Key decision: from Supabase to localStorage

| | Original plan (CP-M3) | What was built (CP-M4) |
|---|---|---|
| Data storage | Supabase PostgreSQL tables `members`, `tasks`, `events` | Browser `localStorage` (keys `clubHub.*`) via `src/js/storage.js` |
| Data rules | Database: foreign key, `ON DELETE RESTRICT`, `date` column, `NULLS LAST` sort | JavaScript: `validation.js`, `storage.js`, `dates.js` |
| Hosting | Vercel | None; runs locally with `npm start` at `http://localhost:8000` |
| Record | [`0001`](decisions/0001-backend-stack.md) (`06d9c68`, `9b47aef`) | [`0002`](decisions/0002-localstorage-for-mvp.md) (`475c83a`) |

**Sequence:** Supabase was chosen in CP-M3 (`06d9c68`), deferred while D08 used `localStorage` as a temporary stand-in (`8e24df4`), and replaced for the MVP in CP-M4 (`475c83a`). None of the Supabase or Vercel setup was ever built.

**Why (from decision 0002):** the CP-M4 goal was an MVP that anyone can clone and run by following the README. Supabase would have required a cloud project that pauses after about 7 days of low activity, SQL tables and Row Level Security policies, and a project URL and key for everyone who clones the repository. Without login it would not have added real security. The PRD allows this choice: no real-time updates, demonstration data allowed, and no full authentication required (PRD §11).

**Cost (from decision 0002):** data is not shared between people or devices, there is no real access control, and clearing site data erases everything. Decision 0002 lists the seven changes a shared, production-ready version would need.

---

## 3. Completed work by PRD story

All nine Must Have stories (PRD §8) are built. The tests listed for each story are mapped in [`test-plan.md`](test-plan.md) §4.

| Story | Status | First built | Completed |
|---|---|---|---|
| 1 — View Assigned Tasks | Done | `8e24df4` (D08) | `475c83a` (moved to `src/`, tests) |
| 2 — View Task Due Dates | Done | `8e24df4` (D08) | `2decf33` (D11 unit tests), `475c83a` |
| 3 — View Upcoming Club Events | Done | `475c83a` (CP-M4) | `475c83a` |
| 4 — View Tasks and Events Together | Done | `475c83a` (CP-M4) | `475c83a` |
| 7 — Assign Tasks | Done | `8e24df4` (D08, fixed demo roster) | `475c83a` (assignees come from the saved roster) |
| 9 — Mark Task Complete | Done | `8e24df4` (D08) | `475c83a` (re-checks the saved assignee) |
| 10 — Edit, Reassign, or Delete Tasks | Done | `8e24df4` (D08) | `475c83a` (role re-checked before each change) |
| 11 — Manage Club Events | Done | `475c83a` (CP-M4) | `475c83a` |
| 12 — Manage Club Roster | Done | `475c83a` (CP-M4) | `475c83a` |

Supporting work that is also done:

* **Planning:** concept brief (`5754fde`), PRD (`fc4640c`, `0fc4ddd`), architecture and decision 0001 (`06d9c68`, `9b47aef`).
* **Test documentation:** D08 checks (`8e24df4`, `1430f19`), D11 checks (`2decf33`), MVP test plan with acceptance-criteria mapping and deliberate-break results (`475c83a`).
* **Setup:** README, `npm start`, `npm test`, `npm run test:e2e` (`475c83a`); setup clarifications (`0e525a6`); `.env.example` and `.gitignore` (`c0ca888`); this backlog (`b9dfb79`); root-level `CLAUDE.md` (`dde05ff`).

---

## 4. Deferred, cut, and Won't Have

These are different things; none of them is part of the current MVP.

### 4.1 Deferred (planned for a future version)

| Item | History | Evidence |
|---|---|---|
| Story 5 — Task Reminders | "Should Have" in the first PRD; moved to Deferred Stories in the revision. Not built, not tested. | `fc4640c` → `0fc4ddd`; PRD §7 Deferred Stories; test plan intro |
| Story 6 — Event Reminders | Same as Story 5. | Same |
| Story 8 — Assignment Notifications | Same as Story 5. | Same |
| PRD §16 open questions | Visual design of the demo picker, extra sorting or filtering, an expanded completed-task view, more removed-member workflows. Listed as future decisions. | PRD §16 |

### 4.2 Cut or replaced

| Item | What happened | Evidence |
|---|---|---|
| Supabase / PostgreSQL backend | Chosen in CP-M3, deferred in D08, replaced by `localStorage` for the MVP. Never set up. | `06d9c68`, `8e24df4`, `475c83a`; decisions 0001 and 0002 |
| `supabase-js` client and planned `js/supabase.js` | Not built; pages call `src/js/storage.js`. | Architecture §0 |
| Vercel hosting | Not built; the app runs locally and is not deployed. | Architecture §0; README |
| Running with `python3 -m http.server` from the repository root | Used in D08 and D11; replaced by `npm start` (`scripts/serve.js`) when the app moved to `src/`. The README still lists Python as an optional alternative. | `8e24df4` README; `475c83a`; README "Other ways to run" |
| Browser test TK-27 | Removed because it could pass without checking anything; the gap is recorded as a test limitation. | Test plan §2 and §10 |

### 4.3 Won't Have this semester (PRD §8)

Task reminders, event reminders, assignment notifications, calendar or email integrations, automatic importing of events or tasks, multiple clubs, recurring events, advanced permission systems, multiple assignees for one task, task due times, real-time updates, confetti or reward features, advanced analytics, and automatic task assignment based on member availability.

---

## 5. Current status

**Implemented:** all nine Must Have stories, in plain HTML, CSS, and JavaScript under `src/`, with data in `localStorage`, a "Viewing as" demo picker (not authentication), demo data relative to the day it is created, and a local Node server. The app and test code have not changed since `475c83a`; later commits changed only `README.md`, `.gitignore`, and `.env.example`.

**Last recorded test results** ([`test-plan.md`](test-plan.md) §2, run on 2026-11-29): unit tests 69 passed, 0 failed; browser tests 81 passed, 0 failed; the browser suite repeated five times gave 405 passed, 0 failed, none flaky. These are a record of that run only.

**Known limitations** ([`test-plan.md`](test-plan.md) §10, decision 0002):

* Data lives in one browser on one computer and is not shared between people or devices.
* No real authentication: anyone can choose any member, including an officer, and "officers only" is enforced only by page code.
* Browser tests run in Chromium only and in one time zone (America/New_York).
* The role check after the delete confirmation is not tested (TK-27 was removed).
* The "Enter a real calendar date." message for impossible dates (such as Feb 30) is checked only by unit tests; in the browser, the date field reports such input as empty.
* Whether due dates and completed tasks are "clear" to a person is not automated.

**Manual checks** (no completed results are recorded in the repository):

| Check | Recorded result | Source |
|---|---|---|
| MC-1 Due-first and Overdue are easy to see | NOT RUN | Test plan §9 |
| MC-2 A completed task looks clearly complete | NOT RUN | Test plan §9 |
| MC-3 Required-field messages are easy to notice | NOT RUN | Test plan §9 |
| MC-4 Real delete confirmation dialogs and Cancel | NOT RUN | Test plan §9 |
| MC-5 Main flow in Firefox or Safari | NOT RUN | Test plan §9 |
| MC-6 Fresh clone following only the README | NOT RUN | Test plan §9 |
| D11 P1–P6 (historical, older app version) | NOT RUN | [`d11-dates-checks.md`](d11-dates-checks.md) |
| D08 checks (historical, older app version) | 2 passed manually (R6, R2), 34 NOT RUN | [`d08-crud-checks.md`](d08-crud-checks.md) |

---

## 6. Remaining work (Open)

| Item | Why it is open | Source |
|---|---|---|
| Run manual checks MC-1 to MC-5 and record what was seen | Still `NOT RUN` in the test plan. | Test plan §9 |
| Record a result for MC-6, or leave it as `NOT RUN` | The test plan has no recorded MC-6 result. It stays `NOT RUN` until a person performs it and records what they saw. | Test plan §9 |
| Make the install command consistent | **Completed** in the final consistency pass: test plan §1 and the comment in `playwright.config.js` now say `npm ci`, matching the README (`0e525a6`). Decision 0002 (Consequences) still says `npm install` and is left unchanged on purpose, because it is a historical decision record and the sentence is still true. | Test plan §1, `playwright.config.js` |
| Add a project `CLAUDE.md` | **Completed** in `dde05ff`: root-level `CLAUDE.md` added. | Repository root |
| Run both test suites again before submission | Recorded results are a snapshot from 2026-11-29. | Test plan §2 |

Not planned for this semester: everything in section 4, and the production changes listed in decision 0002 (real authentication, a shared database, server-side access rules, hosting).

---

## 7. Commit index

| Commit | Date | Milestone | What it added or changed |
|---|---|---|---|
| `5754fde` | 2026-09-06 | Concept | Concept brief ("Task Board" for the PSA e-board) |
| `fc4640c` | 2026-09-27 | PRD | First PRD: Club Task and Event Hub, Stories 1–8 |
| `0fc4ddd` | 2026-09-27 | PRD | Revised PRD: Must Have Stories 1–4, 7, 9–12; Stories 5, 6, 8 deferred |
| `06d9c68` | 2026-10-11 | CP-M3 | Architecture, diagram, decision 0001 (Supabase) |
| `9b47aef` | 2026-10-11 | CP-M3 | Rework to the rubric: five-line decision record, labeled diagram |
| `8e24df4` | 2026-10-27 | D08 | Task CRUD prototype with `localStorage`; 36 checks |
| `1430f19` | 2026-10-27 | D08 | Manual review results; Discovery Log completed |
| `2decf33` | 2026-11-17 | D11 | Unit tests A–I for due dates; `package.json` |
| `475c83a` | 2026-11-29 | CP-M4 | Events, roster, `src/` layout, Node server, 69 unit + 81 browser tests, test plan, decision 0002 |
| `0e525a6` | 2026-12-01 | D12 | README setup improvements (`npm ci`, Node check, no secrets) |
| `c0ca888` | 2026-12-11 (UTC) | Final submission | `.env.example`, `.env` ignored, README setup step |
| `b9dfb79` | 2026-12-11 (UTC) | Final submission | This backlog (`docs/backlog.md`) |
| `dde05ff` | 2026-12-11 (UTC) | Final submission | Root-level `CLAUDE.md` (project instructions for Claude Code) |
