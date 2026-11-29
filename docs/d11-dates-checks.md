# D11 — Story 2 (View Task Due Dates) Checks

> **Historical record (D11, Nov 2026).** This describes the tests as added at commit `2decf33`, before CP-M4. Paths below such as `js/dates.js` now live under `src/` (the file is `src/js/dates.js`), and `tests/dates.test.js` now loads it from there. `npm test` now runs these nine tests (A–I) **plus** the unit tests added in CP-M4, so its total is no longer 9, and `package.json` now also has `start` and `test:e2e` scripts and a Playwright dev dependency. For current instructions see [`../README.md`](../README.md); for current tests and results see [`test-plan.md`](test-plan.md).

**D11 question:** How would you know you didn't break it?

**Feature:** Story 2 — View Task Due Dates (`docs/02-prd.md` §7), plus the related due-date, overdue, ordering, and local-date rules in PRD §10 and §13 and in `docs/03-architecture.md`.

**Code under test:** `js/dates.js` — `compareTasks`, `isOverdue`, `formatDueDate`, `todayLocalISO` (which uses `toLocalISODate`).

This document has two separate parts. They are never merged.

| Part | What it covers | Who runs it |
|---|---|---|
| **1. Automated tests** (A–I) | The date logic in `js/dates.js`, run in Node without a browser | `npm test` |
| **2. Manual page checks** (P1–P6) | What a member actually **sees** on the pages | The student, by hand in a real browser |

A passing automated test does **not** mean a person has seen the page. The manual checks stay `NOT RUN` until the student performs them.

---

## How to run the automated tests

Requirements: [Node.js](https://nodejs.org/) 22 or newer. Nothing to install — the tests use Node's built-in test runner (`node:test`) and the project has **no dependencies**.

From the repository folder:

```bash
npm test
```

or, without npm:

```bash
node --test
```

Expected ending of the output when everything passes:

```
# tests 9
# pass 9
# fail 0
```

Notes:

* `npm test` exits with code `0` when every test passes and a non-zero code if any test fails.
* The line `ExperimentalWarning: The MockTimers API is an experimental feature` is expected. It comes from Node's fake-clock feature used to freeze "today", and it does not mean a test failed.
* The tests set their own time zone and their own clock, so the results should be the same on any computer, on any day, at any time.

### How the tests reach `js/dates.js`

`js/dates.js` is a plain browser script: its functions are globals and it has no `export`s. The test file reads the **real** `js/dates.js` and runs it with Node's `vm.runInThisContext`, the same way a browser runs a `<script>` tag. Nothing from `dates.js` is copied into the tests, and **no app code was changed** to make testing possible. If someone edits `js/dates.js`, the tests check the edited file.

### Files

```
package.json          Only an "npm test" script. No dependencies.
tests/dates.test.js   Automated tests A–I
docs/d11-dates-checks.md   This document
```

---

## Part 1 — Automated tests

**Sources:** "PRD" = `docs/02-prd.md`. "ARCH" = `docs/03-architecture.md`.

**Source types:**

* **PRD criterion** — a direct acceptance criterion or requirement written in the PRD.
* **Architecture expectation** — a decision in the architecture document that interprets the PRD. It is not written as an acceptance criterion in the PRD.
* **Additional local-date requirement** — a requirement stated in the architecture, supported by related PRD language.

| ID | Source type | Source (exact wording) | What the test checks | Initial result |
|---|---|---|---|---|
| **A** | PRD criterion | PRD §7 Story 2: *"Due dates are displayed clearly enough for members to distinguish which tasks are due first."* PRD §10 Tasks: *"Tasks with due dates appear first, ordered by earliest due date."* | Four dated tasks given out of order (Nov 20, Nov 5, Dec 1, Nov 12) are sorted by `compareTasks` to Nov 5 → Nov 12 → Nov 20 → Dec 1. | **PASS** |
| **B** | PRD criterion | PRD §10 Tasks: *"Tasks without due dates appear after tasks with due dates."* | One undated task placed **first** in the input is sorted after both dated tasks. | **PASS** |
| **C** | PRD criterion | PRD §10 Tasks: *"Completed tasks remain in the same ordering but are clearly marked complete."* | The same four tasks sort into the same order whether none or some of them are complete (including the earliest one). Checks ordering only; "clearly marked complete" is a page check (P5). | **PASS** |
| **D** | PRD criterion | PRD §13 Due Dates: *"A task with a past due date must be identifiable as overdue."* PRD §10 Tasks: *"Tasks with a due date before today are labeled as overdue."* | With today frozen at Nov 17, 2026, incomplete tasks due Nov 16 and Oct 1 return `isOverdue = true`. | **PASS** |
| **E** | PRD criterion | PRD §10 Tasks: *"Tasks with a due date **before** today are labeled as overdue."* (so a task due today is not) | With today frozen at Nov 17, 2026, tasks due Nov 17 (today) and Nov 18 (tomorrow) return `isOverdue = false`. | **PASS** |
| **F** | PRD criterion | PRD §7 Story 2: *"A task without a due date does not display an invented due date."* PRD §13 Due Dates: *"A task without a due date must not receive an invented date."* PRD §10 Tasks: *"No due date is invented when one was not provided."* | A task with no due date (`""`, the way `js/storage.js` stores it) is never overdue, complete or not — so no date is assumed for it. The words shown on the page ("No due date") are a page check (P2). | **PASS** |
| **G** | **Architecture expectation — not a direct PRD acceptance criterion** | ARCH §5 *"Overdue label only on incomplete tasks"* and ARCH §9 assumption 4: *"The overdue label applies only to incomplete tasks."* This interprets PRD §10: *"Overdue tasks remain visible until completed or deleted."* | A task due Nov 10 (with today = Nov 17) is overdue while incomplete and **not** overdue once complete. | **PASS** |
| **H** | PRD criterion | PRD §7 Story 2: *"A task may have a due date represented as a calendar date."* and *"Due dates do not include required times."* PRD §13 Due Dates: *"A task with a due date must display that date."* PRD §10 Tasks: *"Due date — optional, calendar date only."* | `formatDueDate` shows `2026-11-03` as `Nov 3, 2026`, `2026-01-01` as `Jan 1, 2026`, `2026-12-31` as `Dec 31, 2026`, and `2028-02-29` as `Feb 29, 2028`, with no time of day, in four time zones: New York, UTC, Honolulu (UTC−10), and Kiritimati (UTC+14). An off-by-one-day bug would show up in at least one of these zones. | **PASS** |
| **I** | **Additional local-date requirement** (architecture, with related PRD language) | ARCH §3.1: *"Work out "today" from the browser's local date (not UTC) and use it to label overdue tasks."* ARCH §8 risk: *"Using the UTC date instead of the local date."* Related PRD language: PRD §10 Events: *""Today" is based on the current local date where the app is being used."* and PRD §10 Tasks: *"a due date before today."* | The clock is frozen at **2026-11-18 02:30 UTC**, which is **9:30 p.m. on Nov 17 in New York**. The test first confirms the two dates really differ: in UTC `todayLocalISO()` is `2026-11-18`, in New York it is `2026-11-17`. Then, in New York, a task due Nov 17 is **not** overdue (it is due today) and a task due Nov 16 **is** overdue. If `dates.js` used the UTC date, the Nov 17 task would wrongly show as overdue. | **PASS** |

**Not tested on purpose:** the order of two tasks with the **same** due date. The PRD gives no rule for this (ARCH §5: *"The PRD doesn't say how to order two tasks with the same due date"*); the tie-breaker is only an architecture assumption (ARCH §9 assumption 5). The tests give every task a different due date so none of them depends on tie-breaking.

### Initial automated run

* **Date:** 2026-11-17
* **Where:** Claude Code cloud container, Node.js v22.23.4
* **Command:** `npm test` (runs `node --test`)
* **Result:** **9 tests, 9 passed, 0 failed** (exit code 0)
* **Who:** run by Claude, not by the student. The student has not yet run the tests on their own computer.

### Can these tests fail? (one-time sanity check)

A test that can never fail tells you nothing. To check this, deliberately broken **copies** of `js/dates.js` were made in a temporary folder outside the project and the same tests were run against each copy. The real `js/dates.js` was never changed, and the broken copies were deleted afterwards. This check is not part of `npm test` and its script is not committed.

| # | Bug put into the copy | Tests that failed |
|---|---|---|
| 1 | "Today" uses the UTC date instead of the local date | I |
| 2 | Overdue ignores completion | G |
| 3 | Overdue uses "on or before today" instead of "before today" | E, I |
| 4 | Undated tasks sorted before dated tasks | B, C |
| 5 | `formatDueDate` reads the date as UTC midnight | H |
| 6 | Latest due date sorted first | A, B, C |

Every bug was caught by at least one test.

### Deliberate break-and-restore of the real `js/dates.js`

This D11 experiment broke the **actual** app file, one change at a time, to prove the tests notice. Only one break was made. The test files and every other app file were left alone.

* **Date:** 2026-11-17, in the Claude Code cloud container (Node.js v22.23.4), on branch `claude/practical-euler-lwkor2`.

| Step | What was done | Result |
|---|---|---|
| 1. Break | In `js/dates.js`, `todayLocalISO()` was changed from `return toLocalISODate(new Date());` to `return new Date().toISOString().slice(0, 10);`, so "today" became the **UTC** date instead of the local date. | — |
| 2. Prediction | Only **test I** should fail: it is the only test whose frozen clock (9:30 p.m. Nov 17 in New York = Nov 18 UTC) puts the local and UTC dates on different days. D–G use noon, when both dates agree; A–C and H never call `todayLocalISO()`. | — |
| 3. `npm test` | Run against the broken file. | **8 passed, 1 failed** (exit code 1). Only **I** failed, as predicted: `expected '2026-11-17'`, `actual '2026-11-18'` at `tests/dates.test.js:265`. |
| 4. Restore | `git restore js/dates.js` | `git diff js/dates.js` was empty — the file matched the committed version again. |
| 5. `npm test` | Run against the restored file. | **9 passed, 0 failed** (exit code 0). |

**What the failure demonstrated:** a realistic one-line bug — using the UTC date as "today" — would make a task due today show as **Overdue** for a New York member any evening after 7 p.m. Eastern. During the day the app would look completely normal, which is why D08's 36 automated checks never covered it (D08 note 2: local-date "today" was "not verified by automation") and why tests D–G, which run at noon, also miss it. Test I catches it because it freezes the clock at an evening instant where the local and UTC dates differ, and it fails with a message that points to the exact wrong date. This answers the D11 question for this feature: if someone breaks local "today", `npm test` will say so.

---

## Part 2 — Manual page checks

These check what a member **sees**, which the automated tests above do not cover. The automated tests only check the functions in `js/dates.js`; they do not open `index.html` or `officer-tasks.html`.

**Every manual check is `NOT RUN`.** Only the student changes a result, after doing the steps by hand and writing down what they saw.

### Starting state

1. From the repository folder run `python3 -m http.server 8000` and open <http://localhost:8000>.
2. Reset to the demo data: DevTools → Application → Local Storage → `http://localhost:8000`, delete the `clubHub.*` keys, then refresh.

The demo data gives Jordan three tasks: *Send event recap email* (due 2 days ago, overdue), *Reserve room for general meeting* (due in 5 days), and *Update club bulletin board* (no due date). "Hub" = `index.html`; "Officer page" = `officer-tasks.html`.

| ID | Related test / source | Steps | Expected visible result | Manual result | What the student saw |
|---|---|---|---|---|---|
| **P1** | A, B · Story 2, §10 | On the Hub, choose **Jordan**. | Order from top: *Send event recap email* → *Reserve room for general meeting* → *Update club bulletin board*. | NOT RUN | |
| **P2** | F · Story 2, §13 | Look at *Update club bulletin board* on Jordan's Hub, then on the Officer page (as Avery). | It shows **"No due date"** on both pages; no date is shown for it, and it has no Overdue label. | NOT RUN | |
| **P3** | D · §13, §10 | Look at *Send event recap email* on Jordan's Hub. | It shows an **Overdue** label and its due date (2 days ago). | NOT RUN | |
| **P4** | H · Story 2, §13 | As Avery on the Officer page, create a task for Jordan due **Nov 3, 2026**. View it on the Officer page and on Jordan's Hub. | Officer page shows **Nov 3, 2026**; Hub shows **Due Nov 3, 2026** — not Nov 2 or Nov 4, and no time of day. | NOT RUN | |
| **P5** | C, G · §10, ARCH assumption 4 | On Jordan's Hub, click **Mark complete** on the overdue *Send event recap email*. | It shows **Complete**, the **Overdue** label disappears, and it stays in the same position in the list. | NOT RUN | |
| **P6** | I · ARCH §3.1, PRD §10 | In the evening, **after 7 p.m. Eastern** (when the UTC date is already tomorrow), create a task for Jordan due **today**. | The task does **not** show Overdue. | NOT RUN | |

**Also judge by eye (no pass/fail rule):** Are the due dates and Overdue labels easy to read? Can you tell at a glance which task is due first? (PRD §7 Story 2: *"displayed clearly enough for members to distinguish which tasks are due first."*) Record your opinion here: *not yet recorded*.

Manual totals: **0 run, 0 passed, 0 failed, 6 NOT RUN.**
