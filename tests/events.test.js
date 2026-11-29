// Automated tests for Story 3 — View Upcoming Club Events (date logic).
//
// These tests load the REAL src/js/dates.js file, the same file the browser
// loads. Nothing is copied here. Its top-level functions (isUpcomingEvent,
// compareEvents, getUpcomingEvents, formatEventDate, formatEventTime, ...)
// become globals, just as they do in the browser.
//
// What a member SEES on the hub (both sections together, the empty message,
// optional details shown only when provided) is checked by the browser tests
// (npm run test:e2e), not here.
//
// Sources:  PRD = docs/02-prd.md   ARCH = docs/03-architecture.md
// Run with: npm test

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const datesFile = path.join(__dirname, "..", "src", "js", "dates.js");
vm.runInThisContext(fs.readFileSync(datesFile, "utf8"), { filename: datesFile });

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

function freezeClock(t, isoInstant) {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(isoInstant) });
}

// Noon on Sunday, Nov 29, 2026 in New York (17:00 UTC): local and UTC dates
// are the same day here. The local-vs-UTC case is tested separately (EV-F).
const NOON_NOV_29_NEW_YORK = "2026-11-29T17:00:00Z";

let nextId = 1;
function makeEvent(title, date, startTime) {
  return {
    id: nextId++,
    title: title,
    date: date,
    startTime: startTime || "",
    endTime: "",
    location: "",
    description: "",
  };
}

function titles(events) {
  return events.map(function (event) {
    return event.title;
  });
}

test(
  "EV-A — an event dated today is upcoming " +
    "[PRD §7 Story 3: 'Events occurring today are displayed'; PRD §10 Events: " +
    "'An upcoming event is an event whose date is today or later']",
  function (t) {
    freezeClock(t, NOON_NOV_29_NEW_YORK);
    assert.equal(isUpcomingEvent(makeEvent("Today", "2026-11-29")), true);
    assert.equal(isUpcomingEvent(makeEvent("Today, with time", "2026-11-29", "09:00")), true);
  }
);

test(
  "EV-B — an event dated before today is NOT upcoming " +
    "[PRD §7 Story 3: 'Events occurring before today are not displayed in " +
    "Upcoming Events'; PRD §13 Events: 'Past events must not appear in Upcoming Events']",
  function (t) {
    freezeClock(t, NOON_NOV_29_NEW_YORK);
    assert.equal(isUpcomingEvent(makeEvent("Yesterday", "2026-11-28")), false);
    assert.equal(isUpcomingEvent(makeEvent("Last year", "2025-12-01")), false);
  }
);

test(
  "EV-C — an event dated after today is upcoming " +
    "[PRD §10 Events: 'An upcoming event is an event whose date is today or later']",
  function (t) {
    freezeClock(t, NOON_NOV_29_NEW_YORK);
    assert.equal(isUpcomingEvent(makeEvent("Tomorrow", "2026-11-30")), true);
    assert.equal(isUpcomingEvent(makeEvent("Next year", "2027-01-15")), true);
  }
);

test(
  "EV-D — the Upcoming Events list keeps today and future events, drops past " +
    "events, and orders them earliest first " +
    "[PRD §7 Story 3: 'Multiple events are displayed chronologically, with the " +
    "earliest event first'; PRD §13 Events: 'Today's events must appear', 'Past " +
    "events must not appear', 'Future events must appear in chronological order']",
  function (t) {
    freezeClock(t, NOON_NOV_29_NEW_YORK);
    // Deliberately out of order, with past events mixed in.
    const events = [
      makeEvent("Dec 15", "2026-12-15"),
      makeEvent("Nov 1 (past)", "2026-11-01"),
      makeEvent("Nov 29 (today)", "2026-11-29"),
      makeEvent("Jan 3", "2027-01-03"),
      makeEvent("Nov 28 (past)", "2026-11-28"),
      makeEvent("Dec 2", "2026-12-02"),
    ];
    assert.deepEqual(titles(getUpcomingEvents(events)), [
      "Nov 29 (today)",
      "Dec 2",
      "Dec 15",
      "Jan 3",
    ]);
  }
);

test(
  "EV-E — events on the same date: timed events first, earliest time first, " +
    "then events with no time " +
    "[ARCHITECTURE EXPECTATION, not a direct PRD criterion: ARCH §9 assumption 5 " +
    "'events by start_time, with time-less events last'; supports PRD §7 Story 3 " +
    "'displayed chronologically']",
  function (t) {
    freezeClock(t, NOON_NOV_29_NEW_YORK);
    const events = [
      makeEvent("No time", "2026-12-01"),
      makeEvent("6:30 PM", "2026-12-01", "18:30"),
      makeEvent("9:00 AM", "2026-12-01", "09:00"),
      makeEvent("Earlier date, no time", "2026-11-30"),
    ];
    assert.deepEqual(titles(getUpcomingEvents(events)), [
      "Earlier date, no time",
      "9:00 AM",
      "6:30 PM",
      "No time",
    ]);
  }
);

test(
  "EV-F — 'today' for events is the LOCAL date, not the UTC date " +
    "[PRD §10 Events: '\"Today\" is based on the current local date where the " +
    "app is being used']",
  function (t) {
    // 02:30 UTC on Nov 30 = 9:30 p.m. on Nov 29 in New York.
    freezeClock(t, "2026-11-30T02:30:00Z");
    process.env.TZ = "UTC";
    assert.equal(todayLocalISO(), "2026-11-30"); // precondition: dates differ
    process.env.TZ = "America/New_York";
    assert.equal(todayLocalISO(), "2026-11-29");

    // For a member in New York it is still Nov 29, so a Nov 29 event is shown.
    // (If UTC were used, it would wrongly be hidden as past.)
    assert.equal(isUpcomingEvent(makeEvent("Tonight", "2026-11-29", "20:00")), true);
    assert.equal(isUpcomingEvent(makeEvent("Yesterday", "2026-11-28")), false);
  }
);

test(
  "EV-G — no events, or only past events, gives an empty Upcoming Events list " +
    "[PRD §7 Story 3: 'If there are no upcoming events, the section displays a " +
    "message' — this test checks the list is empty; the message is a browser test]",
  function (t) {
    freezeClock(t, NOON_NOV_29_NEW_YORK);
    assert.deepEqual(getUpcomingEvents([]), []);
    assert.deepEqual(
      getUpcomingEvents([makeEvent("Past 1", "2026-11-20"), makeEvent("Past 2", "2026-11-28")]),
      []
    );
  }
);

test(
  "EV-H — building the Upcoming Events list does not change or remove saved " +
    "events [supports PRD §10: past events are 'hidden from the Upcoming Events " +
    "section', not deleted]",
  function (t) {
    freezeClock(t, NOON_NOV_29_NEW_YORK);
    const events = [makeEvent("B future", "2026-12-10"), makeEvent("A past", "2026-11-01")];
    const before = JSON.stringify(events);
    getUpcomingEvents(events);
    assert.equal(JSON.stringify(events), before);
  }
);

test(
  "EV-I — an event date displays as that calendar date with no day shift in " +
    "any time zone [PRD §7 Story 3: 'An event displayed in Upcoming Events " +
    "includes a title and date']",
  function () {
    const zones = ["America/New_York", "UTC", "Pacific/Honolulu", "Pacific/Kiritimati"];
    const cases = [
      ["2026-11-29", "Sun, Nov 29, 2026"],
      ["2026-12-31", "Thu, Dec 31, 2026"],
      ["2027-01-01", "Fri, Jan 1, 2027"],
    ];
    zones.forEach(function (zone) {
      process.env.TZ = zone;
      cases.forEach(function (pair) {
        assert.equal(formatEventDate(pair[0]), pair[1], pair[0] + " in " + zone);
      });
    });
  }
);

test(
  "EV-J — optional event time: shown when provided, nothing invented when not " +
    "[PRD §7 Story 3: 'Optional event details may include time, location, and " +
    "description'; PRD §10 Events: 'Start/end time — optional']",
  function () {
    const base = makeEvent("Meeting", "2026-12-01");
    assert.equal(formatEventTime(base), "");
    assert.equal(formatEventTime(Object.assign({}, base, { startTime: "18:30", endTime: "20:00" })), "6:30 PM – 8:00 PM");
    assert.equal(formatEventTime(Object.assign({}, base, { startTime: "09:05" })), "9:05 AM");
    assert.equal(formatEventTime(Object.assign({}, base, { endTime: "17:00" })), "Ends 5:00 PM");
    // 12-hour edge cases.
    assert.equal(formatTime("00:00"), "12:00 AM");
    assert.equal(formatTime("12:00"), "12:00 PM");
    assert.equal(formatTime("23:59"), "11:59 PM");
  }
);
