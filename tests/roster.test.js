// Automated tests for Story 12 — Manage Club Roster (validation + storage),
// including the PRD §13 Roster break tests.
//
// Loads the REAL src/js/dates.js, storage.js, validation.js, and
// current-user.js into a new sandbox with its own in-memory localStorage for
// each test. A "refresh" is simulated by loading the app again from the same
// saved data.
//
// What the officer SEES (messages, Officers only, assignee options on the
// task page) is checked by the browser tests in e2e/roster.spec.js.
//
// Sources:  PRD = docs/02-prd.md
// Run with: npm test

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const jsDir = path.join(__dirname, "..", "src", "js");
const appScripts = ["dates.js", "storage.js", "validation.js", "current-user.js"].map(function (name) {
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

function refresh(loaded) {
  return loadApp(Object.fromEntries(loaded.data));
}

const plain = (value) => JSON.parse(JSON.stringify(value));
const names = (app) => plain(app.getMembers().map((m) => m.name));

// Seed roster: 1 Avery (officer), 2 Morgan (officer), 3 Jordan (member, 3 tasks),
// 4 Sam (member, no tasks). Seed tasks: Avery 1, Morgan 1, Jordan 3.

// ---------------------------------------------------------------------------
// Validation — validateMember
// ---------------------------------------------------------------------------

test(
  "RS-A — a name is required; role must be Member or Officer " +
    "[PRD §7 Story 12: 'A roster member can be assigned a role of Member or " +
    "Officer'; PRD §10 Roster: each member has 'Name' and 'Role: Member or Officer']",
  function () {
    const { app } = loadApp();
    const members = app.getMembers();
    assert.deepEqual(plain(app.validateMember({ name: "Riley", role: "member" }, members, null).errors), {});
    assert.deepEqual(plain(app.validateMember({ name: "Riley", role: "officer" }, members, null).errors), {});
    assert.deepEqual(plain(app.validateMember({ name: "   ", role: "member" }, members, null).errors), {
      name: "Member name is required.",
    });
    assert.deepEqual(plain(app.validateMember({ name: "Riley", role: "admin" }, members, null).errors), {
      role: "Choose a role: Member or Officer.",
    });
  }
);

test(
  "RS-B — a duplicate name is refused (case-insensitive), but a member may keep " +
    "their own name when edited [ASSUMPTION — the PRD does not say; names are the " +
    "only thing shown in the picker and assignee list]",
  function () {
    const { app } = loadApp();
    const members = app.getMembers();
    assert.deepEqual(plain(app.validateMember({ name: " jordan ", role: "member" }, members, null).errors), {
      name: "A member named jordan is already on the roster.",
    });
    assert.deepEqual(plain(app.validateMember({ name: "Jordan", role: "officer" }, members, 3).errors), {});
    assert.equal(app.validateMember({ name: "  Riley   Ann ", role: "member" }, members, null).fields.name, "Riley Ann");
  }
);

// ---------------------------------------------------------------------------
// Add / edit / change role
// ---------------------------------------------------------------------------

test(
  "RS-C — an officer can add a member with either role; it is kept after a " +
    "refresh and can be chosen as a task assignee " +
    "[PRD §7 Story 12: 'An officer can add a member to the club roster', 'A " +
    "roster member can be selected as a task assignee']",
  function () {
    const first = loadApp();
    const riley = first.app.createMember({ name: "Riley", role: "member" });
    const casey = first.app.createMember({ name: "Casey", role: "officer" });
    assert.equal(riley.id, 5);
    assert.equal(casey.id, 6);

    const second = refresh(first);
    assert.deepEqual(names(second.app), ["Avery", "Morgan", "Jordan", "Sam", "Riley", "Casey"]);
    assert.equal(second.app.findMember(6).role, "officer");
    // The task page accepts any roster member as the assignee (findMember).
    assert.ok(second.app.findMember(5));
    second.app.createTask({ name: "Welcome Riley", assigneeId: 5, description: "", dueDate: "" });
    assert.equal(second.app.tasksAssignedTo(5).length, 1);
  }
);

test(
  "RS-D — renaming a member keeps their task assignments and changes nothing " +
    "in tasks or events [PRD §7 Story 12; Step 4 requirement: roster edits must " +
    "not change tasks, events, or assignments]",
  function () {
    const first = loadApp();
    first.app.getTasks();
    first.app.getEvents();
    const tasksBefore = first.data.get("clubHub.tasks");
    const eventsBefore = first.data.get("clubHub.events");

    assert.deepEqual(plain(first.app.updateMember(3, { name: "Jordan Lee", role: "member" })), { ok: true });

    const second = refresh(first);
    assert.equal(second.app.findMember(3).name, "Jordan Lee");
    assert.equal(second.app.memberName(3), "Jordan Lee");
    assert.equal(second.app.tasksAssignedTo(3).length, 3);
    assert.equal(second.data.get("clubHub.tasks"), tasksBefore);
    assert.equal(second.data.get("clubHub.events"), eventsBefore);
  }
);

test(
  "RS-E — an officer can change a role from Member to Officer and back, and " +
    "the change is kept after a refresh " +
    "[PRD §7 Story 12: 'A roster member can be assigned a role of Member or Officer']",
  function () {
    const first = loadApp();
    first.app.updateMember(4, { name: "Sam", role: "officer" });
    let second = refresh(first);
    assert.equal(second.app.isOfficer(second.app.findMember(4)), true);

    second.app.updateMember(1, { name: "Avery", role: "member" });
    const third = refresh(second);
    assert.equal(third.app.isOfficer(third.app.findMember(1)), false);
  }
);

test(
  "RS-F — the only officer cannot be changed to Member (the club keeps at least " +
    "one officer) [Step 4 requirement 11; not a PRD criterion]",
  function () {
    const { app } = loadApp();
    assert.deepEqual(plain(app.updateMember(2, { name: "Morgan", role: "member" })), { ok: true });
    assert.deepEqual(plain(app.updateMember(1, { name: "Avery", role: "member" })), {
      ok: false,
      reason: "last-officer",
    });
    assert.equal(app.findMember(1).role, "officer");
    // Renaming the last officer is still allowed.
    assert.deepEqual(plain(app.updateMember(1, { name: "Avery K", role: "officer" })), { ok: true });
  }
);

test("RS-G — editing a member who is no longer on the roster is refused and does not re-add them", function () {
  const { app } = loadApp();
  assert.deepEqual(plain(app.updateMember(99, { name: "Ghost", role: "member" })), {
    ok: false,
    reason: "not-found",
  });
  assert.equal(app.getMembers().length, 4);
});

// ---------------------------------------------------------------------------
// Remove (PRD §13 Roster)
// ---------------------------------------------------------------------------

test(
  "RS-H — a member with no tasks can be removed; they are gone after a refresh " +
    "and can no longer be chosen as an assignee " +
    "[PRD §7 Story 12: 'A removed member cannot be selected as a new task assignee']",
  function () {
    const first = loadApp();
    assert.deepEqual(plain(first.app.removeMember(4)), { ok: true, taskCount: 0 });
    const second = refresh(first);
    assert.deepEqual(names(second.app), ["Avery", "Morgan", "Jordan"]);
    assert.equal(second.app.findMember(4), undefined);
  }
);

test(
  "RS-I — a member with assigned tasks cannot be removed " +
    "[PRD §13 Roster: 'A member with assigned tasks cannot be removed from the roster']",
  function () {
    const { app, data } = loadApp();
    app.getTasks();
    const tasksBefore = data.get("clubHub.tasks");
    assert.deepEqual(plain(app.removeMember(3)), { ok: false, reason: "has-tasks", taskCount: 3 });
    assert.ok(app.findMember(3), "still on the roster");
    assert.equal(data.get("clubHub.tasks"), tasksBefore, "tasks unchanged");
  }
);

test(
  "RS-J — COMPLETED tasks also block removal " +
    "[PRD §13 Roster: 'A member with assigned tasks cannot be removed'; ARCH §9 " +
    "assumption 2: 'while they have any tasks (complete or not)']",
  function () {
    const { app } = loadApp();
    // Avery's only seed task (id 4) is already complete; Morgan is also an
    // officer, so only the task rule can block this.
    const averyTasks = plain(app.tasksAssignedTo(1));
    assert.equal(averyTasks.length, 1);
    assert.equal(averyTasks[0].isComplete, true);
    assert.deepEqual(plain(app.removeMember(1)), { ok: false, reason: "has-tasks", taskCount: 1 });
  }
);

test(
  "RS-K — after the member's tasks are reassigned or deleted, they can be " +
    "removed [PRD §13 Roster: 'The officer must first reassign or delete that " +
    "member's assigned tasks', 'Once the member has no assigned tasks, the " +
    "officer can remove them']",
  function () {
    const { app } = loadApp();
    const jordanTasks = plain(app.tasksAssignedTo(3));
    // Reassign one to Sam, delete the other two.
    app.updateTask(jordanTasks[0].id, { assigneeId: 4 });
    app.deleteTask(jordanTasks[1].id);
    app.deleteTask(jordanTasks[2].id);
    assert.deepEqual(plain(app.removeMember(3)), { ok: true, taskCount: 0 });
    assert.equal(app.tasksAssignedTo(4).length, 1, "the reassigned task now belongs to Sam");
  }
);

test(
  "RS-L — the only officer cannot be removed [Step 4 requirement 11; not a PRD criterion]",
  function () {
    const { app } = loadApp();
    // Clear both officers' tasks so only the officer rule applies.
    app.deleteTask(4);
    app.deleteTask(5);
    assert.deepEqual(plain(app.removeMember(2)), { ok: true, taskCount: 0 });
    assert.deepEqual(plain(app.removeMember(1)), { ok: false, reason: "last-officer", taskCount: 0 });
    assert.ok(app.findMember(1));
  }
);

test(
  "RS-M — a removed member's id is never reused: a new member gets a new id, " +
    "so old references (saved 'Viewing as', old tasks) never point to them",
  function () {
    const first = loadApp();
    // Viewing as Sam (id 4, the highest id, no tasks), then Sam is removed.
    first.app.setCurrentMemberId(4);
    assert.equal(first.app.removeMember(4).ok, true);
    const riley = first.app.createMember({ name: "Riley", role: "member" });
    assert.equal(riley.id, 5, "id 4 is not reused");

    const second = refresh(first);
    assert.equal(second.app.getCurrentMember(), null, "the stale choice is cleared, not given to Riley");
    assert.equal(second.app.tasksAssignedTo(5).length, 0, "Riley starts with no tasks");

    // Even if the counter key were lost, ids still in use (members or task
    // assignees) are never handed out again.
    second.data.delete("clubHub.lastMemberId");
    const third = refresh(second);
    assert.equal(third.app.createMember({ name: "Casey", role: "member" }).id, 6);
  }
);

test(
  "RS-N — a task that points at a missing member (old or edited data) is never " +
    "given to a new member who is added later",
  function () {
    // Saved data where task 9 points at member 7, who is not on the roster.
    const loaded = loadApp({
      "clubHub.members": JSON.stringify([{ id: 1, name: "Avery", role: "officer" }]),
      "clubHub.tasks": JSON.stringify([
        { id: 9, name: "Orphan task", description: "", assigneeId: 7, dueDate: "", isComplete: false, createdAt: "2026-11-01T00:00:00.000Z" },
      ]),
    });
    const added = loaded.app.createMember({ name: "New person", role: "member" });
    assert.ok(added.id > 7, "new id skips every id still used by a task");
    assert.equal(loaded.app.tasksAssignedTo(added.id).length, 0);
  }
);

// ---------------------------------------------------------------------------
// Storage safety
// ---------------------------------------------------------------------------

test(
  "RS-O — adding, editing, and removing members never changes saved tasks or events",
  function () {
    const loaded = loadApp();
    loaded.app.getTasks();
    loaded.app.getEvents();
    const tasksBefore = loaded.data.get("clubHub.tasks");
    const eventsBefore = loaded.data.get("clubHub.events");

    const riley = loaded.app.createMember({ name: "Riley", role: "member" });
    loaded.app.updateMember(riley.id, { name: "Riley B", role: "officer" });
    loaded.app.removeMember(riley.id);
    loaded.app.removeMember(4);
    loaded.app.removeMember(3); // refused: has tasks

    assert.equal(loaded.data.get("clubHub.tasks"), tasksBefore);
    assert.equal(loaded.data.get("clubHub.events"), eventsBefore);
  }
);

test(
  "RS-P — a saved roster is used as saved; unreadable roster data restores only " +
    "the roster (tasks and events kept), without the old re-seeding bug",
  function () {
    const roster = JSON.stringify([
      { id: 1, name: "Avery", role: "officer" },
      { id: 8, name: "Riley", role: "member" },
    ]);
    let loaded = loadApp({ "clubHub.members": roster });
    assert.deepEqual(names(loaded.app), ["Avery", "Riley"]);

    const tasks = JSON.stringify([]);
    const events = JSON.stringify([]);
    loaded = loadApp({ "clubHub.members": "not json{", "clubHub.tasks": tasks, "clubHub.events": events });
    assert.equal(loaded.app.getMembers().length, 4);
    assert.equal(loaded.data.get("clubHub.tasks"), tasks);
    assert.equal(loaded.data.get("clubHub.events"), events);
    assert.equal(vm.runInContext("storageNotice", loaded.app), "Saved data couldn't be read, so the demo data was restored.");
  }
);
