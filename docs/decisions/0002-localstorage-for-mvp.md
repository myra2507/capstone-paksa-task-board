# 0002 — Use browser localStorage for the MVP instead of Supabase

*Status: Accepted, 2026-11-29 (CP-M4). For the MVP, this replaces the backend chosen in [`0001-backend-stack.md`](0001-backend-stack.md); 0001 is kept as the record of the original plan.*

## Context

* [`0001`](0001-backend-stack.md) (CP-M3, Oct 2026) chose Supabase (PostgreSQL + its REST API) as the backend and Vercel as the host. None of it was set up.
* The D08 prototype (Oct 2026) stored tasks and a demo roster in the browser's `localStorage` as a temporary stand-in, so task create/read/update/delete could be built and tested without a database.
* For CP-M4 (the final capstone gate), the goal is a working MVP that someone else can clone from GitHub and run by following the README, with automated tests for every MVP acceptance criterion.
* The PRD allows this: it needs no real-time updates, users may refresh to see saved changes, sample or demonstration data may be used, and full authentication is not required — a demo user selection is enough (PRD §11).
* Constraints: plain HTML, CSS, and JavaScript; no unnecessary dependencies; limited time before the CP-M4 deadline.

## Decision

The MVP stores the club roster, tasks, and events in the browser's `localStorage` (keys starting with `clubHub.`), through `src/js/storage.js`. There is no backend server, database, hosting, or authentication. The app is served locally by a small Node.js static file server (`scripts/serve.js`, started with `npm start`).

Data rules that 0001 planned to enforce in the database are enforced in JavaScript instead:

| Rule (PRD) | Planned in 0001 | Implemented as |
|---|---|---|
| A task has exactly one assignee who is on the roster (Story 7) | Foreign key | `validateTask()` checks the current saved roster before saving |
| A member with assigned tasks cannot be removed (§13 Roster) | `ON DELETE RESTRICT` | `removeMember()` refuses while any task (complete or not) is assigned to them |
| Due dates are calendar dates with no time (Story 2) | `date` column | Stored as `"YYYY-MM-DD"` text; `dates.js` never converts it through UTC |
| Dated tasks first, undated last (§10) | `ORDER BY ... NULLS LAST` | `compareTasks()` in `dates.js` |

## Alternatives considered

* **Supabase, as planned in 0001.** Would give one shared database for every user and database-level rules. Not chosen for the MVP because it requires creating and maintaining a cloud project (free projects pause after about 7 days of low activity, per 0001), writing SQL tables and Row Level Security policies, and giving every person who clones the repo a working project URL and key — which conflicts with "clone and run by following the README". Without login it would also not add real security (0001 and the architecture's §6 already note that the database cannot tell who is asking).
* **Firebase.** Rejected in 0001 for the reasons recorded there; nothing in CP-M4 changed that.
* **A custom local server with a file or SQLite database.** Would let data survive across browsers on one computer, but adds a server and dependencies the PRD does not need, and would still not be shared between people without hosting.

## Consequences and limitations

* **Runs anywhere with Node.js 22+:** no account, keys, environment variables, or `.env` file are needed. `npm install` only installs the browser-test tool.
* **Not shared:** each browser on each computer has its own separate data. Officers and members on different devices do not see the same tasks, so this cannot run a real club.
* **No real access control:** "Viewing as" can be set to anyone, and "Officers only" is enforced only by page code. Anyone with browser developer tools can read or change the data.
* **Fragile data:** clearing site data erases everything. Unreadable saved data is replaced with demo data (with a notice) one key at a time, so one bad key does not wipe the others.
* **Demo data only:** the app should hold only fake data (same assumption as the architecture document).
* **Easy to test:** unit tests run the real `src/js` files with an in-memory `localStorage`, and browser tests start from empty storage in every test.

## What would need to change for a shared, production-ready database

1. **Real authentication** (for example Supabase Auth or university sign-in) so the app knows who each user is; remove the "Viewing as" picker.
2. **A shared database** (for example the Supabase/PostgreSQL design in [`../03-architecture.md`](../03-architecture.md) §3.3) with the members, tasks, and events tables, foreign keys, `ON DELETE RESTRICT`, and `date` columns.
3. **Server-side access rules** (Row Level Security policies based on the signed-in member's role) so "officers only" and "only your own tasks" are enforced by the database, not the page.
4. **Replace `src/js/storage.js`** with database calls. Its functions currently return results immediately; database calls are asynchronous, so every page that uses them would need to wait for results and handle network errors.
5. **Configuration and hosting:** a place to keep the project URL and public key (never the secret key), hosting for the static files (for example Vercel), and a plan for keeping a free database project from pausing.
6. **Move data rules into the database** (the table above) and keep the JavaScript checks only for friendly form messages.
7. **Update the tests:** unit tests would need a test database or a stand-in for it, and the browser tests would need seeded test data instead of browser-generated demo data.
