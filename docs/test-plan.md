# Test Plan — Club Task and Event Hub (MVP)

This plan maps every MVP acceptance criterion in [`02-prd.md`](02-prd.md) to the automated tests that check it, records the results of the last full test run, and lists what is checked by hand or not covered at all.

**Source of truth:** the acceptance criteria in PRD §7 (Must Have Stories 1, 2, 3, 4, 7, 9, 10, 11, 12), the functional conditions in PRD §9, the main flow in PRD §6, and the break tests in PRD §13. Deferred Stories 5, 6, and 8 (reminders and notifications) are not part of the MVP and are not tested.

---

## 1. How to run the tests

| Suite | Command | What it runs | Needs |
|---|---|---|---|
| **Unit** | `npm test` | `tests/*.test.js` with Node's built-in test runner (`node --test`). Loads the real files from `src/js/` with an in-memory `localStorage`; no browser. | Node.js 22+. No install. |
| **Browser** | `npm run test:e2e` | `e2e/*.spec.js` with Playwright in headless Chromium against the real pages, served by `scripts/serve.js` on port 8123. | `npm install`, then `npx playwright install chromium` (first time only). |

Notes:

* Every browser test starts in a **fresh browser context**, so `localStorage` is empty and the app creates its demo data (4 fake members, 5 tasks, 5 events) with dates relative to the current day.
* Browser tests run in the **America/New_York** time zone (`playwright.config.js`). Unit tests set their own time zones and freeze the clock where "today" matters.
* Every browser test also fails if the page throws an uncaught JavaScript error (`e2e/helpers.js`).
* The `ExperimentalWarning: The MockTimers API...` line in `npm test` output is expected and is not a failure.

### Test ID key

| Prefix | Type | File | Covers |
|---|---|---|---|
| D11-A … D11-I | Unit | `tests/dates.test.js` (tests named `A` … `I`) | Task due-date ordering, overdue, display, local "today" |
| EV-A … EV-J | Unit | `tests/events.test.js` | Upcoming-event filtering, ordering, display |
| ST-A … ST-H | Unit | `tests/storage.test.js` | Demo data, saved-data safety, no re-seeding |
| EM-A … EM-N | Unit | `tests/event-management.test.js` | Event validation, create/edit/delete, persistence |
| RS-A … RS-P | Unit | `tests/roster.test.js` | Roster validation, add/edit/role/remove, removal rules |
| TM-A … TM-L | Unit | `tests/task-management.test.js` | Task validation, create/edit/reassign/complete/delete |
| HE-1 … HE-11 | Browser | `e2e/hub-events.spec.js` | Upcoming Events on the hub; hub sections independent |
| TK-1 … TK-26 | Browser | `e2e/tasks.spec.js` | Task stories 1, 2, 7, 9, 10 |
| EE-1 … EE-20 | Browser | `e2e/events.spec.js` | Officer event management (Story 11) |
| RO-1 … RO-17 | Browser | `e2e/roster.spec.js` | Officer roster management (Story 12) |
| WF-1 | Browser | `e2e/workflow.spec.js` | The full PRD §6 flow |

TK-22, EE-18, and RO-15 each run three times (as Jordan, as Sam, and with nobody chosen), so the browser suite has 81 test runs from 75 test definitions.

---

## 2. Recorded results

These are the results of the last full runs, made on **2026-11-29** in a Claude Code cloud container (Linux, Node.js v22.23.5, `@playwright/test` 1.63.0 with its Chromium) after Step 5 of CP-M4. They are a record of that run only; they do not say anything about future runs.

| Suite | Command | Result |
|---|---|---|
| Unit | `npm test` | **69 passed, 0 failed** (exit code 0) |
| Browser | `npm run test:e2e` | **81 passed, 0 failed** (exit code 0) |

Unit tests by file: dates 9, events 10, storage 8, event-management 14, roster 16, task-management 12.
Browser tests by file: events 22, hub-events 11, roster 19, tasks 28, workflow 1.

**Repeatability:** in the same session the whole browser suite was also run with `--repeat-each=5`: **405 passed, 0 failed, none flaky.**

**Problems found and fixed in the tests themselves during Step 5** (not in the app):

* TK-4 first failed because `hasText: "Dated task"` also matched "Undated task". Row lookups now match the task name exactly.
* WF-1 failed intermittently (4 of 15 repeated runs) because it read from the page before the officer page had finished loading after a link click. It now waits for the page; afterwards it passed 30 of 30 repeated runs.
* A test intended to check the officer role *after* the delete confirmation (TK-27) was removed because it could not change the user while the dialog was open and could pass without checking anything (see §10).

---

## 3. PRD §6 main flow — WF-1

PRD §6: **"Officer assigns task → task appears in assigned member's hub → member sees task and due date → member sees upcoming events in the same hub → member marks task complete."**

Browser test **WF-1** (`e2e/workflow.spec.js`) performs this flow through the pages only (storage is read only to confirm results):

| § 6 step | What WF-1 does and checks |
|---|---|
| Officer assigns task | As Avery (Officer), creates "Print event flyers" for Sam with a description and a due date 3 days from today; checks "Task created.". Also creates an event dated today. |
| Task appears in assigned member's hub | Opens the hub (`/`), chooses Sam; My Tasks contains exactly that task. |
| Member sees task and due date | Checks the exact due-date text (`Due <date>`), "Not complete", and the description. |
| Member sees upcoming events in the same hub | On the same page, Upcoming Events is visible; the new event for today is listed before an event 4 days away; the seeded past event is not listed. |
| (Visibility) | Switches to Jordan: the task is not in Jordan's My Tasks. |
| Member marks task complete | As Sam, clicks Mark complete; status shows "Complete" and is still "Complete" after a refresh. |
| (Officer view) | As Avery, the officer task page shows the task as "Complete". |

---

## 4. Acceptance criteria → automated tests

"Unit" tests run with `npm test`; all others are browser tests run with `npm run test:e2e`. A test is listed only where it actually checks that criterion.

### Story 1 — View Assigned Tasks

| PRD acceptance criterion | Browser tests | Unit tests |
|---|---|---|
| Given a member has an assigned task, opening the main hub displays that task in **My Tasks**. | TK-1, TK-6, WF-1 | TM-F, TM-G |
| If the member has no assigned tasks, the My Tasks section displays a message indicating that there are no assigned tasks. | TK-2, TK-21, HE-7 | — |
| Tasks assigned to other members are not displayed in the member's My Tasks section. | TK-1, TK-14, WF-1 | TM-G |

### Story 2 — View Task Due Dates

| PRD acceptance criterion | Browser tests | Unit tests |
|---|---|---|
| A task may have a due date represented as a calendar date. | TK-4 | D11-H, TM-E |
| Due dates are displayed clearly enough for members to distinguish which tasks are due first. | TK-3 (order on the hub and exact date text) | D11-A, D11-B, D11-C |
| A task without a due date does not display an invented due date. | TK-3, TK-4 ("No due date"; saved value empty) | D11-F (no Overdue label for an undated task) |
| Due dates do not include required times. | TK-3 (no time in the displayed text) | D11-H, TM-E (a value with a time is refused) |

"Clearly enough" also involves human judgment; see §9 (MC-1) and §10.

### Story 3 — View Upcoming Club Events

| PRD acceptance criterion | Browser tests | Unit tests |
|---|---|---|
| An event displayed in Upcoming Events includes a title and date. | HE-3 | EV-I |
| Optional event details may include time, location, and description. | HE-3, EE-1, EE-2, EE-11 | EV-J |
| Multiple events are displayed chronologically, with the earliest event first. | HE-1, HE-2 | EV-D, EV-E |
| Events occurring before today are not displayed in Upcoming Events. | HE-1, HE-2, HE-5, EE-3, EE-12 | EV-B, EM-J |
| Events occurring today are displayed. | HE-1, HE-2, WF-1 | EV-A, EV-F |
| If there are no upcoming events, the section displays a message indicating that there are no upcoming events. | HE-4, HE-5, EE-17 | EV-G, ST-E, EM-N |

### Story 4 — View Tasks and Events Together

| PRD acceptance criterion | Browser tests | Unit tests |
|---|---|---|
| My Tasks and Upcoming Events are displayed directly on the main hub. | HE-6, WF-1 | — |
| Tasks and events appear in separate sections. | HE-6 | — |
| If there are no tasks, the event section remains visible. | HE-7, HE-9, TK-21 | — |
| If there are no events, the task section remains visible. | HE-8, HE-9 | — |
| A member's main hub never displays another member's tasks. | TK-1, WF-1 | TM-G |
| The main hub is the first page the member sees when entering the app. | HE-6, WF-1 (both open `/` and find the hub) | — |

### Story 7 — Assign Tasks

| PRD acceptance criterion | Browser tests | Unit tests |
|---|---|---|
| A task requires a task name. | TK-9, TK-11 | TM-B |
| A task requires exactly one club-member assignee. | TK-7 (single-choice list), TK-9, TK-10 | TM-C |
| The assignee must be a member of the club roster. | TK-7 (options are exactly the roster), RO-7, RO-13 | TM-C |
| A description is optional. | TK-8 | TM-A |
| A due date is optional. | TK-4, TK-8 | TM-A |
| If an assignee is not selected, the task cannot be saved and the required field is identified. | TK-9, TK-10 | TM-C, TM-D |
| If a task name is not provided, the task cannot be saved and the required field is identified. | TK-9, TK-11 | TM-B, TM-D |
| Officers can assign tasks to any roster member, including themselves or another officer. | TK-6 | — |
| After saving, the assigned member can see the task in My Tasks. | TK-4, TK-6, WF-1, RO-1 | TM-F |

### Story 9 — Mark Task Complete

| PRD acceptance criterion | Browser tests | Unit tests |
|---|---|---|
| A member can mark their own assigned task as complete. | TK-12, WF-1 | TM-J |
| A completed task is clearly shown as complete. | TK-12 (status "Complete", completed styling class, button changes to "Mark incomplete"), TK-13 (officer page shows "Complete") | — |
| A member cannot mark another member's task as complete. | TK-14 (only own tasks have the button), TK-15 (task reassigned in another tab), TK-16 ("Viewing as" changed in another tab) | — |

PRD §10 also says the member can undo completion: TK-12 and TM-J check "Mark incomplete".

### Story 10 — Edit, Reassign, or Delete Tasks

| PRD acceptance criterion | Browser tests | Unit tests |
|---|---|---|
| An officer can edit a task's name, description, or due date. | TK-17 | TM-H |
| Changes are reflected after the app is refreshed. | TK-17, TK-18, TK-19 | TM-H, TM-I, TM-K |
| An officer can reassign a task from one roster member to another. | TK-18 | TM-I |
| After reassignment, the task appears for the new assignee and no longer appears for the previous assignee. | TK-18 | TM-I |
| An officer can delete a task. | TK-19 | TM-K |
| After deletion, the task no longer appears. | TK-19, TK-21 | TM-K |
| An officer cannot save a task without a task name or assignee. | TK-20 (when editing); TK-9 to TK-11 (when creating) | TM-B, TM-C |
| A non-officer cannot edit, reassign, or delete tasks. | TK-22 (×3), TK-23, TK-24, TK-25, TK-26 | — |

### Story 11 — Manage Club Events

| PRD acceptance criterion | Browser tests | Unit tests |
|---|---|---|
| An event requires a title. | EE-5, EE-7, EE-13 | EM-B, EM-D |
| An event requires a date. | EE-5, EE-6, EE-8 | EM-C, EM-D, EM-E |
| Time, location, and description are optional. | EE-2, EE-11 | EM-A |
| If the title or date is missing, the event cannot be saved and the missing required field is identified. | EE-5, EE-6, EE-7 | EM-B, EM-C, EM-D |
| Officers can edit existing events. | EE-10, EE-11, EE-12 | EM-I, EM-J |
| Officers can delete existing events. | EE-15, EE-17 | EM-L |
| Changes to events are reflected after the app is refreshed. | EE-1, EE-10, EE-15 | EM-H, EM-I, EM-L |
| A non-officer cannot create, edit, or delete events. | EE-18 (×3), EE-20 | — |

### Story 12 — Manage Club Roster

| PRD acceptance criterion | Browser tests | Unit tests |
|---|---|---|
| An officer can add a member to the club roster. | RO-1, RO-2 | RS-C |
| A roster member can be assigned a role of Member or Officer. | RO-2, RO-5 | RS-A, RS-E |
| A roster member can be selected as a task assignee. | RO-1 | RS-C |
| A removed member cannot be selected as a new task assignee. | RO-7, RO-13 | RS-H |
| A non-officer cannot change the club roster. | RO-15 (×3), RO-16 | — |

PRD §3 also says officers can "Add, edit, and remove members from the club roster"; editing a member's name is checked by RO-4 and RS-D, and removal by RO-7, RO-9 to RO-11, and RS-H to RS-K.

---

## 5. PRD §9 functional conditions

| # | PRD §9 condition | Tests |
|---|---|---|
| 1 | An officer can create a task with a name and one roster member as the assignee. | TK-6, TK-8, WF-1; unit TM-A, TM-F |
| 2 | The assigned member can open the app and see the task in My Tasks. | TK-4, TK-6, WF-1 |
| 3 | A provided due date is displayed clearly, while a task without a due date does not display an invented date. | TK-3, TK-4; unit D11-H |
| 4 | Today and future events appear in Upcoming Events in chronological order on the same main hub. | HE-1, HE-2, WF-1; unit EV-D |
| 5 | Members do not see another member's task in their My Tasks section. | TK-1, WF-1; unit TM-G |
| 6 | A member can mark their own task as complete. | TK-12, WF-1; unit TM-J |
| 7 | An officer can edit, reassign, and delete tasks, and reassigned tasks appear only for the new assignee. | TK-17, TK-18, TK-19; unit TM-H, TM-I, TM-K |
| 8 | An officer can create, edit, and delete events and manage roster members. | Events: EE-1, EE-10, EE-15. Roster: RO-1, RO-4, RO-5, RO-7. |
| 9 | Empty task and event sections display clear messages instead of appearing broken. | TK-2, HE-4, HE-5, HE-9 |

---

## 6. PRD §13 break tests

| §13 area | Break test (PRD wording) | Tests |
|---|---|---|
| Task Visibility | A task assigned to Member A must appear for Member A. | TK-1, TK-6 |
| | The same task must not appear in Member B's My Tasks. | TK-1, WF-1 |
| | A task must not appear under the wrong assignee after reassignment. | TK-18; unit TM-I |
| Due Dates | A task with a due date must display that date. | TK-3, TK-4; unit D11-H |
| | A task without a due date must not receive an invented date. | TK-3, TK-4 |
| | A task with a past due date must be identifiable as overdue. | TK-3, TK-5; unit D11-D |
| Events | Today's events must appear. | HE-1, HE-2; unit EV-A |
| | Past events must not appear in Upcoming Events. | HE-1, HE-2, HE-5; unit EV-B |
| | Future events must appear in chronological order. | HE-1, HE-2; unit EV-D |
| | An empty event list must display an appropriate message. | HE-4 |
| Reassignment | When a task is reassigned, it must appear for the new assignee. | TK-18 |
| | It must no longer appear for the previous assignee. | TK-18 |
| Empty Sections | An empty My Tasks section must display a message. | TK-2 |
| | An empty Upcoming Events section must display a message. | HE-4, HE-5 |
| | One empty section must not prevent the other section from displaying its content. | HE-7, HE-8, HE-9 |
| Roster | A member with assigned tasks cannot be removed from the roster. | RO-9, RO-10; unit RS-I, RS-J |
| | The officer must first reassign or delete that member's assigned tasks. | RO-9 (message tells the officer to do this), RO-11 |
| | Once the member has no assigned tasks, the officer can remove them from the roster. | RO-11; unit RS-K |

---

## 7. Additional checks (beyond the PRD criteria)

These tests protect behavior the PRD does not state as an acceptance criterion. Where a test checks an **assumption**, the test name says so.

| Behavior | Source | Tests |
|---|---|---|
| Overdue label only on incomplete tasks | Architecture assumption 4 | D11-G, TK-5 |
| "Today" is the local date, not UTC | PRD §10 Events; architecture §3.1 | D11-I, EV-F |
| Events on the same date: timed first, untimed last | Architecture assumption 5 | EV-E, HE-1 |
| An event cannot end before it starts | **Assumption** (PRD silent) | EM-F, EE-9 |
| Two roster members cannot share a name | **Assumption** (PRD silent) | RS-B, RO-3 |
| The club always keeps at least one officer | CP-M4 Step 4 requirement | RS-F, RS-L, RO-6, RO-17 |
| Removed member ids are never reused | CP-M4 Step 4 requirement | RS-M, RS-N, RO-12 |
| Roster, task, and event changes do not change each other's data | CP-M4 Step 3/4 requirements | EM-M, RS-D, RS-O, TM-L, EE-15, RO-14 |
| Saved data is never wiped by re-seeding; unreadable data shows a notice | Storage safety (Step 2) | ST-A to ST-H, RS-P, HE-10, HE-11 |
| Officer pages re-check the role before each change | CP-M4 Steps 3–5 | EE-20, RO-16, TK-23 to TK-26 |
| HTML typed into a title is shown as text | Safety | EE-4 |

---

## 8. Deliberate-break testing

To show that tests fail when the behavior they protect is broken, the code was **temporarily** changed, the suites were run, and the original file was restored from a backup and compared byte-for-byte. No deliberate break was left in the code. Results are as observed at the time; the suites were smaller in earlier steps.

| Step | Temporary break | Tests that failed | What it demonstrated |
|---|---|---|---|
| 2 | Today's events treated as past (`>=` changed to `>`) | EV-A, EV-D, EV-F, ST-B | "Today's events are displayed" is protected. |
| 2 | Events sorted latest first | EV-D, EV-E | Chronological order is protected. |
| 2 | Re-introduced re-seeding of tasks when another key is missing | ST-C, ST-D, ST-F | Saved tasks cannot be silently wiped. |
| 3 | Officer events page no longer re-checks the role on save | EE-20 | A member cannot use an already-open officer events page. |
| 3 | Hub never renders events | 17 browser tests (of 33 at the time): all of HE-1 to HE-11, plus EE-1, EE-2, EE-4, EE-10, EE-11, EE-17 | Stories 3 and 4, and the hub updating after event changes, are protected in the browser. |
| 3 | Event date no longer required | EE-5, EE-6, EE-8 | The required-date rule and its message are protected. |
| 4 | Storage allows removing a member who has tasks | RS-I, RS-J (no browser test failed) | The storage rule is protected by unit tests. Browser tests still passed because the roster page checks the same rule before calling storage. |
| 4 | Task page uses the fixed demo roster instead of the saved roster | RO-1, RO-4, RO-7 | Assignee options follow the current roster. |
| 4 | Member ids can be reused | RS-M, RO-12 | A new member never takes over a removed member's place. |
| 4 | The last officer can be changed to Member | RS-F, RO-6 | The club keeps at least one officer. |
| 5 | My Tasks shows every member's tasks | 17 browser tests, including TK-1, TK-2, TK-14, TK-18, WF-1, HE-7 | Story 1 and §13 Task Visibility are protected. |
| 5 | "Mark complete" checks the assignee as drawn, not as saved | TK-15 | A member cannot complete a task reassigned to someone else. |
| 5 | Officer task page no longer re-checks the role on save | TK-23, TK-24 | A member cannot create, edit, or reassign from an already-open officer task page. |
| 5 | Task name no longer required | TM-B, TM-D, TK-9, TK-11, TK-20 | The required-name rule and its message are protected. |

Note on Step 5: in the first run of the "Mark complete" and "re-check on save" breaks, WF-1 also failed. That was the WF-1 page-loading race described in §2, not the break. After WF-1 was fixed, those two breaks were run again and failed only TK-15, and only TK-23 and TK-24, respectively.

---

## 9. Manual checks

Automated tests do not replace a person using the app. The checks below have **not been run** for this version of the app; the results stay `NOT RUN` until a person performs them. (Earlier manual results recorded in `d08-crud-checks.md` and `d11-dates-checks.md` were for older versions of the app and are not counted here.)

| ID | Check | Why it is manual | Result |
|---|---|---|---|
| MC-1 | On Jordan's hub, can you tell at a glance which task is due first, and is the Overdue label easy to see? | Story 2 "displayed clearly enough" is a human judgment. | NOT RUN |
| MC-2 | Does a completed task look clearly complete? | Story 9 "clearly shown" is partly visual. | NOT RUN |
| MC-3 | Are the required-field messages on the task, event, and roster forms easy to notice and understand? | Readability. | NOT RUN |
| MC-4 | Delete a task, an event, and a member: does the browser's own confirmation dialog appear with the right text, and does Cancel keep the item? | The real dialog's appearance is not tested (Playwright answers it automatically). | NOT RUN |
| MC-5 | Run the main flow (PRD §6) in Firefox or Safari. | Browser tests use Chromium only. | NOT RUN |
| MC-6 | Clone the repository into an empty folder and follow only the README to run the app and both test suites. | Checks the instructions, not the code. Planned for CP-M4 Step 8. | NOT RUN |

---

## 10. Not covered, and limitations

### Acceptance criteria without full automated coverage

Every acceptance criterion in the nine Must Have stories has at least one automated test (§4). Two criteria have a part that automation cannot judge:

| Criterion | What is automated | What is not, and why |
|---|---|---|
| Story 2: "Due dates are displayed clearly enough for members to distinguish which tasks are due first." | Order, exact date text, the Overdue label (TK-3). | Whether it is *clear to a person* is subjective. Manual check MC-1. |
| Story 9: "A completed task is clearly shown as complete." | The "Complete" text, styling class, and button label (TK-12). | Whether it *looks* clearly complete is visual. Manual check MC-2. |

### Limitations of the tests

* **Chromium only.** Browser tests run in headless Chromium. Firefox, Safari, and Edge are not tested (manual check MC-5).
* **One time zone in the browser.** Browser tests run in America/New_York. Other time zones are covered only by unit tests (D11-H, D11-I, EV-F, EV-I).
* **No real authentication.** The MVP has no login (PRD §11); "Viewing as" is a demo picker that anyone can set to any member, including an officer. "Officers only" and "only your own tasks" are enforced by the page code, not a server. The tests prove the *pages* refuse these actions; they do not (and cannot) prove the data is protected. Anyone using browser developer tools can change `localStorage` directly.
* **Role check after the delete confirmation is not tested.** The task page checks the officer role before showing the delete confirmation (tested by TK-25 and TK-26) and again after it is accepted. The second check has no test: the confirmation dialog blocks the page, so a test could not switch the user while it is open. A test written for this (TK-27) could pass without checking anything and was removed.
* **Impossible dates are unit-tested, not browser-tested.** A browser's date field will not hold an impossible date such as Feb 30; it reports an empty value. In the browser, such input therefore shows "…is required" (EE-8). The "Enter a real calendar date." message is checked only by unit tests EM-E and TM-E.
* **Relative demo dates.** Demo data and many test dates are relative to the current day. A test run that crosses midnight could, in principle, see "today" change mid-test. This was not observed.
* **localStorage only.** Data lives in one browser on one computer. Tests use fresh, empty storage; they do not test sharing data between people or devices, which the MVP does not support.
* **Recorded results are a snapshot.** §2 records the 2026-11-29 runs. Anyone changing the code should run both suites again.
