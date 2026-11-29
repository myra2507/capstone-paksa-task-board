// Automated tests for the localStorage storage layer (src/js/storage.js).
//
// Each test loads the REAL src/js/dates.js and src/js/storage.js into a new,
// empty sandbox with its own in-memory localStorage, so tests never share data.
// Nothing from the app is copied here.
//
// Focus for Step 2: events are stored and seeded, and loading any one kind of
// data never re-seeds (wipes) another kind that is already saved.
//
// Sources:  PRD = docs/02-prd.md
// Run with: npm test

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const jsDir = path.join(__dirname, "..", "src", "js");
const appScripts = ["dates.js", "storage.js"].map(function (name) {
  const file = path.join(jsDir, name);
  return new vm.Script(fs.readFileSync(file, "utf8"), { filename: file });
});

// Minimal in-memory stand-in for the browser's localStorage.
function createFakeLocalStorage(initial) {
  const data = new Map(Object.entries(initial || {}));
  return {
    getItem: function (key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem: function (key, value) {
      data.set(key, String(value));
    },
    removeItem: function (key) {
      data.delete(key);
    },
    raw: data,
  };
}

// Loads the app scripts into a new sandbox, the way a page load would.
function loadApp(initialStorage) {
  const localStorage = createFakeLocalStorage(initialStorage);
  const sandbox = vm.createContext({ localStorage: localStorage });
  appScripts.forEach(function (script) {
    script.runInContext(sandbox);
  });
  return {
    app: sandbox,
    localStorage: localStorage,
    notice: function () {
      return vm.runInContext("storageNotice", sandbox);
    },
  };
}

const KEYS = { members: "clubHub.members", tasks: "clubHub.tasks", events: "clubHub.events" };

// Saved data shaped like a browser that used the D08 version (no events key).
const SAVED_MEMBERS = JSON.stringify([
  { id: 1, name: "Avery", role: "officer" },
  { id: 3, name: "Jordan", role: "member" },
]);
const SAVED_TASKS = JSON.stringify([
  {
    id: 7,
    name: "Task the user created",
    description: "",
    assigneeId: 3,
    dueDate: "",
    isComplete: true,
    createdAt: "2026-11-01T00:00:00.000Z",
  },
]);

test(
  "ST-A — first visit (empty storage) seeds members, tasks, and events " +
    "[PRD §11: 'Sample or demonstration data may be used']",
  function () {
    const { app, localStorage } = loadApp();
    assert.equal(app.getMembers().length, 4);
    assert.equal(app.getTasks().length, 5);
    assert.ok(app.getEvents().length > 0);
    assert.ok(localStorage.getItem(KEYS.events) !== null, "events were saved");
  }
);

test(
  "ST-B — seed events include a past event, events today (with and without a " +
    "time), and future events, and some have no optional details " +
    "[PRD §7 Story 3; PRD §13 Events: 'Today's events must appear', 'Past events " +
    "must not appear', 'Future events must appear in chronological order']",
  function () {
    const { app } = loadApp();
    const events = app.getEvents();
    const today = app.todayLocalISO();

    const past = events.filter(function (e) { return e.date < today; });
    const todays = events.filter(function (e) { return e.date === today; });
    const future = events.filter(function (e) { return e.date > today; });
    assert.ok(past.length >= 1, "at least one past event");
    assert.ok(todays.some(function (e) { return e.startTime; }), "a timed event today");
    assert.ok(todays.some(function (e) { return !e.startTime; }), "an untimed event today");
    assert.ok(future.length >= 2, "at least two future events");
    assert.ok(
      events.some(function (e) { return !e.startTime && !e.endTime && !e.location && !e.description; }),
      "an event with only a title and date"
    );
    events.forEach(function (e) {
      assert.ok(e.title, "every seed event has a title");
      assert.match(e.date, /^\d{4}-\d{2}-\d{2}$/, "every seed event has a calendar date");
    });

    // The seeded past event is not in Upcoming Events; all others are.
    const upcoming = app.getUpcomingEvents(events);
    assert.equal(upcoming.length, events.length - past.length);
    assert.ok(upcoming.every(function (e) { return e.date >= today; }));
  }
);

test(
  "ST-C — a browser with saved members and tasks but NO events key gets demo " +
    "events, and its saved members and tasks are kept exactly " +
    "[regression: the old loadData() re-seeded everything when any key was missing]",
  function () {
    const { app, localStorage, notice } = loadApp({
      [KEYS.members]: SAVED_MEMBERS,
      [KEYS.tasks]: SAVED_TASKS,
    });
    assert.ok(app.getEvents().length > 0);
    assert.equal(localStorage.getItem(KEYS.members), SAVED_MEMBERS);
    assert.equal(localStorage.getItem(KEYS.tasks), SAVED_TASKS);
    assert.equal(app.getTasks()[0].name, "Task the user created");
    assert.equal(notice(), "", "a missing key is not an error");
  }
);

test(
  "ST-D — if the members key is missing, saved tasks are still kept " +
    "[regression: the old loadData() replaced saved tasks with demo tasks here]",
  function () {
    const { app, localStorage } = loadApp({ [KEYS.tasks]: SAVED_TASKS });
    assert.equal(app.getMembers().length, 4); // members seeded
    assert.equal(localStorage.getItem(KEYS.tasks), SAVED_TASKS); // tasks untouched
  }
);

test(
  "ST-E — saved events are returned as saved, and an EMPTY saved list stays " +
    "empty (it is not refilled with demo events) " +
    "[PRD §7 Story 3: 'If there are no upcoming events, the section displays a " +
    "message' — an empty list must be possible]",
  function () {
    const savedEvents = [
      { id: 9, title: "Saved event", date: "2027-03-01", startTime: "", endTime: "", location: "", description: "" },
    ];
    let loaded = loadApp({ [KEYS.events]: JSON.stringify(savedEvents) });
    assert.deepEqual(JSON.parse(JSON.stringify(loaded.app.getEvents())), savedEvents);

    loaded = loadApp({ [KEYS.events]: "[]" });
    assert.equal(loaded.app.getEvents().length, 0);
    assert.equal(loaded.localStorage.getItem(KEYS.events), "[]");
  }
);

test(
  "ST-F — unreadable saved events are replaced with demo events and a notice, " +
    "without touching saved members or tasks",
  function () {
    const { app, localStorage, notice } = loadApp({
      [KEYS.members]: SAVED_MEMBERS,
      [KEYS.tasks]: SAVED_TASKS,
      [KEYS.events]: "not json{",
    });
    assert.ok(app.getEvents().length > 0);
    assert.equal(notice(), "Saved data couldn't be read, so the demo data was restored.");
    assert.equal(localStorage.getItem(KEYS.members), SAVED_MEMBERS);
    assert.equal(localStorage.getItem(KEYS.tasks), SAVED_TASKS);
  }
);

test(
  "ST-G — unreadable saved tasks are still restored with the same notice as " +
    "before (existing D08 behavior, check R9), and saved events are kept",
  function () {
    const savedEvents = JSON.stringify([
      { id: 2, title: "Keep me", date: "2027-01-01", startTime: "", endTime: "", location: "", description: "" },
    ]);
    const { app, localStorage, notice } = loadApp({
      [KEYS.members]: SAVED_MEMBERS,
      [KEYS.tasks]: "not json{",
      [KEYS.events]: savedEvents,
    });
    assert.equal(app.getTasks().length, 5);
    assert.equal(notice(), "Saved data couldn't be read, so the demo data was restored.");
    assert.equal(localStorage.getItem(KEYS.events), savedEvents);
  }
);

test(
  "ST-H — existing task changes still save and reload (no regression from " +
    "the storage change) [PRD §7 Story 10: 'Changes are reflected after the app " +
    "is refreshed']",
  function () {
    const first = loadApp();
    first.app.createTask({ name: "New task", assigneeId: 4, description: "", dueDate: "" });
    // Simulate a refresh: new page load with the same saved data.
    const saved = Object.fromEntries(first.localStorage.raw);
    const second = loadApp(saved);
    const names = second.app.getTasks().map(function (t) { return t.name; });
    assert.ok(names.includes("New task"));
    assert.equal(second.app.getTasks().length, 6);
  }
);
