// D11 automated tests for Story 2 — View Task Due Dates.
//
// These tests load the REAL src/js/dates.js file, the same file the browser
// loads with <script src="js/dates.js">. Nothing from dates.js is copied
// here. The file runs as a plain script, so its top-level functions
// (compareTasks, isOverdue, formatDueDate, todayLocalISO, ...) become
// globals, just as they do in the browser.
//
// Sources cited in each test:
//   PRD  = docs/02-prd.md
//   ARCH = docs/03-architecture.md
//
// Run with:  npm test     (or:  node --test)

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const datesFile = path.join(__dirname, "..", "src", "js", "dates.js");
vm.runInThisContext(fs.readFileSync(datesFile, "utf8"), { filename: datesFile });

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

// Every test runs in a known time zone so results do not depend on the
// computer running them. Individual tests may switch zones; the original
// value is restored afterwards.
const originalTZ = process.env.TZ;
beforeEach(function () {
  process.env.TZ = "America/New_York";
});
afterEach(function () {
  if (originalTZ === undefined) {
    delete process.env.TZ;
  } else {
    process.env.TZ = originalTZ;
  }
});

// Freezes the clock (new Date() / Date.now()) at one exact instant for the
// current test only. t.mock is undone automatically when the test ends.
function freezeClock(t, isoInstant) {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(isoInstant) });
}

// Noon on Tuesday, Nov 17, 2026 in New York (17:00 UTC). At this instant the
// New York date and the UTC date are the SAME day, so tests D–G are not
// affected by the local-vs-UTC question (that is tested separately in I).
const NOON_NOV_17_NEW_YORK = "2026-11-17T17:00:00Z";

// Builds a task shaped like the ones js/storage.js saves. An empty string
// means "no due date", exactly as storage.js stores it. Every task gets a
// different createdAt so no test relies on tie-breaking.
let nextId = 1;
function makeTask(name, dueDate, isComplete) {
  const id = nextId++;
  return {
    id: id,
    name: name,
    description: "",
    assigneeId: 3,
    dueDate: dueDate,
    isComplete: Boolean(isComplete),
    createdAt: "2026-11-01T00:00:0" + (id % 10) + ".000Z",
  };
}

function namesInSortedOrder(tasks) {
  return tasks.slice().sort(compareTasks).map(function (task) {
    return task.name;
  });
}

// ---------------------------------------------------------------------------
// Sorting — compareTasks
// ---------------------------------------------------------------------------

test(
  "A — tasks with due dates are ordered earliest due date first " +
    "[PRD §7 Story 2: 'Due dates are displayed clearly enough for members to " +
    "distinguish which tasks are due first'; PRD §10 Tasks: 'Tasks with due " +
    "dates appear first, ordered by earliest due date']",
  function () {
    // Deliberately given out of order.
    const tasks = [
      makeTask("Due Nov 20", "2026-11-20"),
      makeTask("Due Nov 5", "2026-11-05"),
      makeTask("Due Dec 1", "2026-12-01"),
      makeTask("Due Nov 12", "2026-11-12"),
    ];

    assert.deepEqual(namesInSortedOrder(tasks), [
      "Due Nov 5",
      "Due Nov 12",
      "Due Nov 20",
      "Due Dec 1",
    ]);
  }
);

test(
  "B — a task without a due date comes after every task with a due date " +
    "[PRD §10 Tasks: 'Tasks without due dates appear after tasks with due dates']",
  function () {
    // The undated task is placed FIRST in the input so the sort must move it.
    // Only one undated task is used, so this does not depend on tie-breaking.
    const tasks = [
      makeTask("No due date", ""),
      makeTask("Due Dec 31", "2026-12-31"),
      makeTask("Due Nov 2", "2026-11-02"),
    ];

    assert.deepEqual(namesInSortedOrder(tasks), [
      "Due Nov 2",
      "Due Dec 31",
      "No due date",
    ]);
  }
);

test(
  "C — completing tasks does not change their order " +
    "[PRD §10 Tasks: 'Completed tasks remain in the same ordering but are " +
    "clearly marked complete']",
  function () {
    const allIncomplete = [
      makeTask("Due Nov 25", "2026-11-25", false),
      makeTask("No due date", "", false),
      makeTask("Due Nov 10", "2026-11-10", false),
      makeTask("Due Nov 18", "2026-11-18", false),
    ];
    // Same tasks, but two of them are now complete (including the earliest).
    const someComplete = allIncomplete.map(function (task) {
      const copy = Object.assign({}, task);
      copy.isComplete = task.name === "Due Nov 10" || task.name === "Due Nov 25";
      return copy;
    });

    const expected = ["Due Nov 10", "Due Nov 18", "Due Nov 25", "No due date"];
    assert.deepEqual(namesInSortedOrder(allIncomplete), expected);
    assert.deepEqual(namesInSortedOrder(someComplete), expected);
  }
);

// ---------------------------------------------------------------------------
// Overdue — isOverdue
// ---------------------------------------------------------------------------

test(
  "D — an incomplete task with a past due date is overdue " +
    "[PRD §13 Due Dates: 'A task with a past due date must be identifiable as " +
    "overdue'; PRD §10 Tasks: 'Tasks with a due date before today are labeled " +
    "as overdue']",
  function (t) {
    freezeClock(t, NOON_NOV_17_NEW_YORK); // today = 2026-11-17

    assert.equal(isOverdue(makeTask("Due yesterday", "2026-11-16")), true);
    assert.equal(isOverdue(makeTask("Due last month", "2026-10-01")), true);
  }
);

test(
  "E — a task due today, or in the future, is NOT overdue " +
    "[PRD §10 Tasks: overdue means 'a due date before today', so today itself " +
    "is not overdue]",
  function (t) {
    freezeClock(t, NOON_NOV_17_NEW_YORK); // today = 2026-11-17

    assert.equal(isOverdue(makeTask("Due today", "2026-11-17")), false);
    assert.equal(isOverdue(makeTask("Due tomorrow", "2026-11-18")), false);
  }
);

test(
  "F — a task with no due date is never overdue " +
    "[PRD §7 Story 2: 'A task without a due date does not display an invented " +
    "due date'; PRD §13 Due Dates: 'A task without a due date must not receive " +
    "an invented date'; PRD §10 Tasks: 'No due date is invented when one was " +
    "not provided']",
  function (t) {
    freezeClock(t, NOON_NOV_17_NEW_YORK);

    // "" is how js/storage.js stores "no due date".
    assert.equal(isOverdue(makeTask("No due date", "")), false);
    assert.equal(isOverdue(makeTask("No due date, complete", "", true)), false);
  }
);

test(
  "G — a COMPLETED task with a past due date is NOT overdue " +
    "[ARCHITECTURE EXPECTATION, not a direct PRD acceptance criterion: ARCH §5 " +
    "'Overdue label only on incomplete tasks' and ARCH §9 assumption 4 'The " +
    "overdue label applies only to incomplete tasks', interpreting PRD §10 " +
    "'Overdue tasks remain visible until completed or deleted']",
  function (t) {
    freezeClock(t, NOON_NOV_17_NEW_YORK); // today = 2026-11-17

    const pastDue = "2026-11-10";
    assert.equal(isOverdue(makeTask("Past due, incomplete", pastDue, false)), true);
    assert.equal(isOverdue(makeTask("Past due, complete", pastDue, true)), false);
  }
);

// ---------------------------------------------------------------------------
// Display — formatDueDate
// ---------------------------------------------------------------------------

test(
  "H — a due date displays as that same calendar date, with no time and no " +
    "day shift, in any time zone " +
    "[PRD §7 Story 2: 'A task may have a due date represented as a calendar " +
    "date' and 'Due dates do not include required times'; PRD §13 Due Dates: " +
    "'A task with a due date must display that date'; PRD §10 Tasks: 'Due date " +
    "— optional, calendar date only']",
  function () {
    // Pacific/Honolulu (UTC-10) and Pacific/Kiritimati (UTC+14) are extreme
    // offsets: if the date were ever read as UTC midnight, these would show
    // the wrong day.
    const zones = ["America/New_York", "UTC", "Pacific/Honolulu", "Pacific/Kiritimati"];
    const cases = [
      ["2026-11-03", "Nov 3, 2026"],
      ["2026-01-01", "Jan 1, 2026"], // year boundary
      ["2026-12-31", "Dec 31, 2026"], // year boundary
      ["2028-02-29", "Feb 29, 2028"], // leap day
    ];

    zones.forEach(function (zone) {
      process.env.TZ = zone;
      cases.forEach(function (pair) {
        const shown = formatDueDate(pair[0]);
        assert.equal(shown, pair[1], pair[0] + " in " + zone);
        // No time of day appears (no "12:00", no AM/PM).
        assert.doesNotMatch(shown, /\d:\d|AM|PM/, pair[0] + " in " + zone);
      });
    });
  }
);

// ---------------------------------------------------------------------------
// Local "today" — todayLocalISO + isOverdue
// ---------------------------------------------------------------------------

test(
  "I — 'today' is the local date, not the UTC date, when deciding overdue " +
    "[ADDITIONAL LOCAL-DATE REQUIREMENT from the architecture: ARCH §3.1 " +
    "'Work out \"today\" from the browser's local date (not UTC) and use it to " +
    "label overdue tasks' and ARCH §8 risk 'Using the UTC date instead of the " +
    "local date'; related PRD language: PRD §10 Events '\"Today\" is based on " +
    "the current local date where the app is being used' and PRD §10 Tasks " +
    "'a due date before today']",
  function (t) {
    // 02:30 UTC on Nov 18 = 9:30 p.m. on Nov 17 in New York (EST, UTC-5).
    freezeClock(t, "2026-11-18T02:30:00Z");

    // Precondition: at this instant the two dates really are different.
    process.env.TZ = "UTC";
    const utcToday = todayLocalISO();
    process.env.TZ = "America/New_York";
    const newYorkToday = todayLocalISO();

    assert.equal(utcToday, "2026-11-18");
    assert.equal(newYorkToday, "2026-11-17");
    assert.notEqual(newYorkToday, utcToday);

    // For a member in New York it is still Nov 17, so a task due Nov 17 is
    // due TODAY, not overdue. (If dates.js used UTC, this would be overdue.)
    assert.equal(isOverdue(makeTask("Due Nov 17", "2026-11-17")), false);
    // A task due Nov 16 is overdue in New York.
    assert.equal(isOverdue(makeTask("Due Nov 16", "2026-11-16")), true);
  }
);
