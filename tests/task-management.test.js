// Automated tests for the task logic behind Stories 1, 7, 9, and 10
// (validation + storage). Story 2 date logic is in dates.test.js.
//
// Loads the REAL src/js/dates.js, storage.js, and validation.js into a new
// sandbox with its own in-memory localStorage for each test. A "refresh" is
// simulated by loading the app again from the same saved data.
//
// What people SEE on the pages is checked by e2e/tasks.spec.js and
// e2e/workflow.spec.js (npm run test:e2e).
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

const refresh = (loaded) => loadApp(Object.fromEntries(loaded.data));
const plain = (value) => JSON.parse(JSON.stringify(value));
const taskNames = (tasks) => plain(tasks.map((t) => t.name)).sort();

// Seed roster: 1 Avery (officer), 2 Morgan (officer), 3 Jordan, 4 Sam.
// Seed tasks: Jordan has 3, Avery 1 (complete), Morgan 1, Sam none.

// ---------------------------------------------------------------------------
// Validation — validateTask (Story 7, Story 10)
// ---------------------------------------------------------------------------

test(
  "TM-A — a task needs only a name and one roster assignee; description and " +
    "due date are optional [PRD §7 Story 7: 'A task requires a task name', 'A " +
    "task requires exactly one club-member assignee', 'A description is " +
    "optional', 'A due date is optional']",
  function () {
    const { app } = loadApp();
    const result = app.validateTask({ name: " Make flyers ", assigneeId: "3" }, app.getMembers());
    assert.deepEqual(plain(result.errors), {});
    assert.deepEqual(plain(result.fields), { name: "Make flyers", assigneeId: 3, description: "", dueDate: "" });
  }
);

test(
  "TM-B — a missing (or blank) name blocks saving and names the field " +
    "[PRD §7 Story 7: 'If a task name is not provided, the task cannot be " +
    "saved and the required field is identified'; Story 10: 'An officer " +
    "cannot save a task without a task name']",
  function () {
    const { app } = loadApp();
    for (const name of ["", "    "]) {
      const { errors } = app.validateTask({ name: name, assigneeId: 3 }, app.getMembers());
      assert.deepEqual(plain(errors), { name: "Task name is required." }, JSON.stringify(name));
    }
  }
);

test(
  "TM-C — no assignee, or an assignee who is not on the roster, blocks saving " +
    "and names the field [PRD §7 Story 7: 'If an assignee is not selected, the " +
    "task cannot be saved and the required field is identified', 'The assignee " +
    "must be a member of the club roster'; Story 10: '...or assignee']",
  function () {
    const { app } = loadApp();
    for (const assigneeId of ["", "0", "99", "abc"]) {
      const { errors } = app.validateTask({ name: "Make flyers", assigneeId: assigneeId }, app.getMembers());
      assert.deepEqual(plain(errors), { assigneeId: "Choose an assignee." }, assigneeId);
    }
  }
);

test(
  "TM-D — with neither name nor assignee, BOTH fields are identified " +
    "[PRD §7 Story 7: 'the required field is identified']",
  function () {
    const { app } = loadApp();
    assert.deepEqual(plain(app.validateTask({}, app.getMembers()).errors), {
      name: "Task name is required.",
      assigneeId: "Choose an assignee.",
    });
  }
);

test(
  "TM-E — a due date is a calendar date with no time; past dates are allowed " +
    "[PRD §7 Story 2: 'A task may have a due date represented as a calendar " +
    "date', 'Due dates do not include required times'; PRD §10: 'Officers may " +
    "assign a due date that is already in the past']",
  function () {
    const { app } = loadApp();
    const members = app.getMembers();
    const check = (dueDate) => plain(app.validateTask({ name: "T", assigneeId: 3, dueDate: dueDate }, members).errors);
    assert.deepEqual(check("2027-03-05"), {});
    assert.deepEqual(check("2020-01-01"), {}, "past date allowed");
    assert.deepEqual(check("2027-02-30"), { dueDate: "Enter a real calendar date." });
    assert.deepEqual(check("2027-03-05T10:00"), { dueDate: "Enter a real calendar date." }, "no time part");
  }
);

// ---------------------------------------------------------------------------
// Storage — create / my tasks / edit / reassign / complete / delete
// ---------------------------------------------------------------------------

test(
  "TM-F — a new task starts not complete, keeps every field, and is still " +
    "there after a refresh [PRD §10 Tasks: 'Completion status — required and " +
    "false when created'; Story 7: 'After saving, the assigned member can see the task']",
  function () {
    const first = loadApp();
    const created = first.app.createTask({ name: "Make flyers", assigneeId: 4, description: "Color", dueDate: "2027-03-05" });
    assert.equal(created.isComplete, false);
    const second = refresh(first);
    const saved = plain(second.app.tasksAssignedTo(4));
    assert.equal(saved.length, 1);
    assert.equal(saved[0].name, "Make flyers");
    assert.equal(saved[0].description, "Color");
    assert.equal(saved[0].dueDate, "2027-03-05");
    assert.equal(saved[0].isComplete, false);
  }
);

test(
  "TM-G — a member's task list holds only tasks assigned to them " +
    "[PRD §7 Story 1: 'Tasks assigned to other members are not displayed in " +
    "the member's My Tasks section'; PRD §13 Task Visibility]",
  function () {
    const { app } = loadApp();
    assert.deepEqual(taskNames(app.tasksAssignedTo(3)), [
      "Reserve room for general meeting",
      "Send event recap email",
      "Update club bulletin board",
    ]);
    assert.deepEqual(taskNames(app.tasksAssignedTo(1)), ["Order snacks for social"]);
    assert.deepEqual(taskNames(app.tasksAssignedTo(4)), []);
    assert.ok(app.tasksAssignedTo(3).every((t) => t.assigneeId === 3));
  }
);

test(
  "TM-H — editing a task's name, description, and due date is kept after a " +
    "refresh, and clearing the due date leaves no date [PRD §7 Story 10: 'An " +
    "officer can edit a task's name, description, or due date', 'Changes are " +
    "reflected after the app is refreshed']",
  function () {
    const first = loadApp();
    assert.equal(first.app.updateTask(5, { name: "Draft spring budget", description: "New", dueDate: "" }), true);
    const second = refresh(first);
    const task = plain(second.app.getTasks().find((t) => t.id === 5));
    assert.equal(task.name, "Draft spring budget");
    assert.equal(task.description, "New");
    assert.equal(task.dueDate, "");
    assert.equal(task.assigneeId, 2, "assignee unchanged");
  }
);

test(
  "TM-I — a reassigned task belongs only to the new assignee, also after a " +
    "refresh [PRD §7 Story 10: 'After reassignment, the task appears for the " +
    "new assignee and no longer appears for the previous assignee'; PRD §13 Reassignment]",
  function () {
    const first = loadApp();
    first.app.updateTask(1, { assigneeId: 4 });
    const second = refresh(first);
    assert.ok(second.app.tasksAssignedTo(4).some((t) => t.id === 1));
    assert.ok(!second.app.tasksAssignedTo(3).some((t) => t.id === 1));
  }
);

test(
  "TM-J — marking complete and then incomplete (undo) are each kept after a " +
    "refresh [PRD §7 Story 9: 'A member can mark their own assigned task as " +
    "complete'; PRD §10: 'The member can undo completion']",
  function () {
    const first = loadApp();
    first.app.setTaskComplete(3, true);
    const second = refresh(first);
    assert.equal(second.app.getTasks().find((t) => t.id === 3).isComplete, true);
    second.app.setTaskComplete(3, false);
    const third = refresh(second);
    assert.equal(third.app.getTasks().find((t) => t.id === 3).isComplete, false);
  }
);

test(
  "TM-K — a deleted task is gone, also after a refresh [PRD §7 Story 10: 'An " +
    "officer can delete a task', 'After deletion, the task no longer appears']",
  function () {
    const first = loadApp();
    assert.equal(first.app.deleteTask(2), true);
    const second = refresh(first);
    assert.ok(!second.app.getTasks().some((t) => t.id === 2));
    assert.equal(second.app.deleteTask(2), false);
    assert.equal(second.app.updateTask(2, { name: "Back?" }), false, "an edit cannot bring it back");
  }
);

test("TM-L — task changes never change saved events or the roster", function () {
  const loaded = loadApp();
  loaded.app.getEvents();
  loaded.app.getMembers();
  const before = [loaded.data.get("clubHub.events"), loaded.data.get("clubHub.members")];
  const t = loaded.app.createTask({ name: "X", assigneeId: 4, description: "", dueDate: "" });
  loaded.app.updateTask(t.id, { assigneeId: 3 });
  loaded.app.setTaskComplete(t.id, true);
  loaded.app.deleteTask(t.id);
  assert.deepEqual([loaded.data.get("clubHub.events"), loaded.data.get("clubHub.members")], before);
});
