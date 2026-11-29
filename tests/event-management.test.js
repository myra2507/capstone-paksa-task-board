// Automated tests for Story 11 — Manage Club Events (validation + storage).
//
// Loads the REAL src/js/dates.js, storage.js, and validation.js into a new
// sandbox with its own in-memory localStorage for each test. A "refresh" is
// simulated by loading the app again from the same saved data.
//
// What the officer SEES (field messages, Officers only, the hub updating) is
// checked by the browser tests in e2e/events.spec.js (npm run test:e2e).
//
// Sources:  PRD = docs/02-prd.md
// Run with: npm test

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const jsDir = path.join(__dirname, "..", "src", "js");
const appScripts = ["dates.js", "storage.js", "validation.js"].map(function (name) {
  const file = path.join(jsDir, name);
  return new vm.Script(fs.readFileSync(file, "utf8"), { filename: file });
});

function loadApp(saved) {
  const data = new Map(Object.entries(saved || {}));
  const localStorage = {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
  const sandbox = vm.createContext({ localStorage: localStorage });
  appScripts.forEach((script) => script.runInContext(sandbox));
  return { app: sandbox, data: data };
}

// Simulates refreshing the page: a new page load reading the same saved data.
function refresh(loaded) {
  return loadApp(Object.fromEntries(loaded.data));
}

// Plain copy so objects from the sandbox compare cleanly with deepEqual.
const plain = (value) => JSON.parse(JSON.stringify(value));

const VALID = {
  title: "Bake sale",
  date: "2027-02-14",
  startTime: "",
  endTime: "",
  location: "",
  description: "",
};

// ---------------------------------------------------------------------------
// Validation — validateEvent
// ---------------------------------------------------------------------------

test(
  "EM-A — title and date are enough; time, location, description are optional " +
    "[PRD §7 Story 11: 'An event requires a title', 'An event requires a date', " +
    "'Time, location, and description are optional']",
  function () {
    const { app } = loadApp();
    const result = app.validateEvent({ title: "Bake sale", date: "2027-02-14" });
    assert.deepEqual(plain(result.errors), {});
    assert.deepEqual(plain(result.fields), VALID);
  }
);

test(
  "EM-B — a missing title blocks saving and names the title field " +
    "[PRD §7 Story 11: 'If the title or date is missing, the event cannot be " +
    "saved and the missing required field is identified']",
  function () {
    const { app } = loadApp();
    for (const title of ["", "   "]) {
      const { errors } = app.validateEvent(Object.assign({}, VALID, { title: title }));
      assert.deepEqual(plain(errors), { title: "Event title is required." }, JSON.stringify(title));
    }
  }
);

test(
  "EM-C — a missing date blocks saving and names the date field " +
    "[PRD §7 Story 11: 'If the title or date is missing, the event cannot be " +
    "saved and the missing required field is identified']",
  function () {
    const { app } = loadApp();
    const { errors } = app.validateEvent(Object.assign({}, VALID, { date: "" }));
    assert.deepEqual(plain(errors), { date: "Event date is required." });
  }
);

test(
  "EM-D — when both are missing, BOTH fields are identified " +
    "[PRD §7 Story 11: 'the missing required field is identified']",
  function () {
    const { app } = loadApp();
    const { errors } = app.validateEvent({});
    assert.deepEqual(plain(errors), {
      title: "Event title is required.",
      date: "Event date is required.",
    });
  }
);

test(
  "EM-E — an invalid date blocks saving and names the date field " +
    "[PRD §7 Story 11: 'An event requires a date'; PRD §10 Events: 'Date — required']",
  function () {
    const { app } = loadApp();
    for (const date of ["2026-02-30", "2026-13-01", "2026-00-10", "11/29/2026", "abc", "2026-1-5"]) {
      const { errors } = app.validateEvent(Object.assign({}, VALID, { date: date }));
      assert.deepEqual(plain(errors), { date: "Enter a real calendar date." }, date);
    }
    // Leap day: valid in 2028, invalid in 2027.
    assert.deepEqual(plain(app.validateEvent(Object.assign({}, VALID, { date: "2028-02-29" })).errors), {});
    assert.ok(app.validateEvent(Object.assign({}, VALID, { date: "2027-02-29" })).errors.date);
  }
);

test(
  "EM-F — optional times are checked only when given; an end time before the " +
    "start time is refused [PRD §10 Events: 'Start/end time — optional'; " +
    "end-after-start is an ASSUMPTION — the PRD does not state it]",
  function () {
    const { app } = loadApp();
    const check = (extra) => plain(app.validateEvent(Object.assign({}, VALID, extra)).errors);
    assert.deepEqual(check({ startTime: "18:00", endTime: "20:00" }), {});
    assert.deepEqual(check({ startTime: "18:00" }), {});
    assert.deepEqual(check({ endTime: "20:00" }), {});
    assert.deepEqual(check({ startTime: "25:00" }), { startTime: "Enter a valid start time." });
    assert.deepEqual(check({ endTime: "7pm" }), { endTime: "Enter a valid end time." });
    assert.deepEqual(check({ startTime: "20:00", endTime: "18:00" }), {
      endTime: "End time must be after the start time.",
    });
  }
);

test("EM-G — text is trimmed, and a past date is allowed (it is just not upcoming)", function () {
  const { app } = loadApp();
  const result = app.validateEvent({
    title: "  Picnic  ",
    date: "2020-05-01",
    location: "  Quad ",
    description: " Bring food ",
  });
  assert.deepEqual(plain(result.errors), {});
  assert.equal(result.fields.title, "Picnic");
  assert.equal(result.fields.location, "Quad");
  assert.equal(result.fields.description, "Bring food");
  assert.equal(app.isUpcomingEvent(result.fields), false);
});

// ---------------------------------------------------------------------------
// Storage — createEvent / updateEvent / deleteEvent
// ---------------------------------------------------------------------------

test(
  "EM-H — creating an event saves every field and it is still there after a " +
    "refresh [PRD §7 Story 11: 'Changes to events are reflected after the app " +
    "is refreshed']",
  function () {
    const first = loadApp();
    const before = first.app.getEvents().length;
    const fields = {
      title: "Movie night",
      date: first.app.localDateFromToday(7),
      startTime: "19:00",
      endTime: "21:30",
      location: "Room 101",
      description: "Popcorn provided.",
    };
    const created = first.app.createEvent(fields);
    assert.equal(created.id, 6, "new id is one more than the largest seed id");

    const second = refresh(first);
    const saved = second.app.getEvents();
    assert.equal(saved.length, before + 1);
    const found = plain(saved.find((e) => e.title === "Movie night"));
    assert.deepEqual(found, Object.assign({ id: 6 }, fields));
    // It is upcoming, so the hub would list it.
    assert.ok(second.app.getUpcomingEvents(saved).some((e) => e.title === "Movie night"));
  }
);

test(
  "EM-I — editing changes the event, including clearing optional fields, and " +
    "the change survives a refresh [PRD §7 Story 11: 'Officers can edit " +
    "existing events', 'Changes to events are reflected after the app is refreshed']",
  function () {
    const first = loadApp();
    // Seed event 4 "General meeting" has a time, location, and description.
    const ok = first.app.updateEvent(4, {
      title: "General meeting (moved)",
      date: first.app.localDateFromToday(2),
      startTime: "17:00",
      endTime: "",
      location: "",
      description: "",
    });
    assert.equal(ok, true);

    const second = refresh(first);
    const edited = plain(second.app.findEvent(4));
    assert.deepEqual(edited, {
      id: 4,
      title: "General meeting (moved)",
      date: second.app.localDateFromToday(2),
      startTime: "17:00",
      endTime: "",
      location: "",
      description: "",
    });
    assert.equal(second.app.getEvents().filter((e) => e.title === "General meeting").length, 0);
  }
);

test(
  "EM-J — editing an event's date to the past removes it from Upcoming Events " +
    "but keeps it saved [PRD §7 Story 3: 'Events occurring before today are " +
    "not displayed in Upcoming Events']",
  function () {
    const first = loadApp();
    first.app.updateEvent(5, Object.assign({}, first.app.findEvent(5), { date: first.app.localDateFromToday(-1) }));
    const second = refresh(first);
    assert.ok(second.app.findEvent(5), "still saved");
    assert.ok(!second.app.getUpcomingEvents(second.app.getEvents()).some((e) => e.id === 5));
  }
);

test(
  "EM-K — editing an event that no longer exists returns false and does not " +
    "recreate it",
  function () {
    const { app } = loadApp();
    const before = app.getEvents().length;
    assert.equal(app.updateEvent(999, VALID), false);
    assert.equal(app.getEvents().length, before);
  }
);

test(
  "EM-L — deleting removes only that event, and it stays gone after a refresh " +
    "[PRD §7 Story 11: 'Officers can delete existing events', 'Changes to events " +
    "are reflected after the app is refreshed']",
  function () {
    const first = loadApp();
    const before = first.app.getEvents().map((e) => e.id);
    assert.equal(first.app.deleteEvent(3), true);
    const second = refresh(first);
    const after = second.app.getEvents().map((e) => e.id);
    assert.deepEqual(plain(after), plain(before.filter((id) => id !== 3)));
    assert.equal(second.app.deleteEvent(3), false, "deleting again finds nothing");
  }
);

test(
  "EM-M — creating, editing, and deleting events never changes saved tasks " +
    "or the roster",
  function () {
    const loaded = loadApp();
    loaded.app.getMembers();
    loaded.app.getTasks();
    const tasksBefore = loaded.data.get("clubHub.tasks");
    const membersBefore = loaded.data.get("clubHub.members");

    const created = loaded.app.createEvent(VALID);
    loaded.app.updateEvent(created.id, Object.assign({}, VALID, { title: "Changed" }));
    loaded.app.deleteEvent(created.id);
    loaded.app.deleteEvent(1);

    assert.equal(loaded.data.get("clubHub.tasks"), tasksBefore);
    assert.equal(loaded.data.get("clubHub.members"), membersBefore);
  }
);

test(
  "EM-N — deleting every event leaves an empty list that is NOT refilled with " +
    "demo events after a refresh [PRD §7 Story 3: 'If there are no upcoming " +
    "events, the section displays a message']",
  function () {
    const first = loadApp();
    first.app.getEvents().map((e) => e.id).forEach((id) => first.app.deleteEvent(id));
    const second = refresh(first);
    assert.equal(second.app.getEvents().length, 0);
    assert.deepEqual(plain(second.app.getUpcomingEvents(second.app.getEvents())), []);
  }
);
