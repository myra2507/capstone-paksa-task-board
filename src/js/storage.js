// PROTOTYPE STORAGE (localStorage)
//
// This file stores the club roster, tasks, and events in the browser's localStorage.
// The architecture document planned a Supabase database; the MVP uses
// localStorage instead (see the README), so there is no server.
//
// Limitations of this prototype storage:
// - Data lives only in this one browser on this one computer.
//   Other people and other browsers do not see the same tasks.
// - Clearing the browser's site data deletes every change and
//   brings back the seeded demo data.
// - The roster starts as fake demo members; officers can change it on
//   officer-roster.html.
// - Nothing here enforces rules on the server. The page code checks the rules.
//
// There is no database or server in the MVP.

const STORAGE_KEYS = {
  members: "clubHub.members",
  tasks: "clubHub.tasks",
  events: "clubHub.events",
};

// Set when saved data could not be read and the demo data was restored.
let storageNotice = "";

// Demo members are fake people. Sam starts with no tasks so the empty
// My Tasks message can be checked.
function buildSeedMembers() {
  return [
    { id: 1, name: "Avery", role: "officer" },
    { id: 2, name: "Morgan", role: "officer" },
    { id: 3, name: "Jordan", role: "member" },
    { id: 4, name: "Sam", role: "member" },
  ];
}

// Seed due dates are relative to today so the overdue and future examples
// stay meaningful whenever the demo data is created.
function buildSeedTasks() {
  const now = new Date().toISOString();
  return [
    {
      id: 1,
      name: "Reserve room for general meeting",
      description: "Book a room that holds at least 30 people.",
      assigneeId: 3,
      dueDate: localDateFromToday(5),
      isComplete: false,
      createdAt: now,
    },
    {
      id: 2,
      name: "Send event recap email",
      description: "",
      assigneeId: 3,
      dueDate: localDateFromToday(-2),
      isComplete: false,
      createdAt: now,
    },
    {
      id: 3,
      name: "Update club bulletin board",
      description: "Add the new semester calendar.",
      assigneeId: 3,
      dueDate: "",
      isComplete: false,
      createdAt: now,
    },
    {
      id: 4,
      name: "Order snacks for social",
      description: "",
      assigneeId: 1,
      dueDate: localDateFromToday(3),
      isComplete: true,
      createdAt: now,
    },
    {
      id: 5,
      name: "Draft budget proposal",
      description: "Include last semester's spending.",
      assigneeId: 2,
      dueDate: localDateFromToday(14),
      isComplete: false,
      createdAt: now,
    },
  ];
}

// Seed event dates are relative to the day the data is created, so the demo
// always has a past event (hidden), events today (shown), and future events.
// Some events have no time, location, or description, because those are
// optional (PRD Story 3). Events are listed out of order on purpose.
function buildSeedEvents() {
  return [
    {
      id: 1,
      title: "Spring planning retreat",
      date: localDateFromToday(10),
      startTime: "",
      endTime: "",
      location: "",
      description: "",
    },
    {
      id: 2,
      title: "Welcome mixer (past)",
      date: localDateFromToday(-3),
      startTime: "17:00",
      endTime: "19:00",
      location: "Student Center Room 204",
      description: "This event is in the past, so it should not appear in Upcoming Events.",
    },
    {
      id: 3,
      title: "Officer check-in",
      date: localDateFromToday(0),
      startTime: "",
      endTime: "",
      location: "",
      description: "An event today with no time.",
    },
    {
      id: 4,
      title: "General meeting",
      date: localDateFromToday(0),
      startTime: "18:30",
      endTime: "20:00",
      location: "Hall of Languages 107",
      description: "Monthly meeting for all members.",
    },
    {
      id: 5,
      title: "Volunteer day",
      date: localDateFromToday(4),
      startTime: "10:00",
      endTime: "",
      location: "Main Quad",
      description: "",
    },
  ];
}

// Returns the parsed array, null if the key is missing, or throws if the
// saved value is not a JSON array.
function readArray(key) {
  const raw = localStorage.getItem(key);
  if (raw === null) {
    return null;
  }
  const value = JSON.parse(raw);
  if (!Array.isArray(value)) {
    throw new Error(key + " is not a list");
  }
  return value;
}

// Reads ONE key. If it is missing, only that key is seeded. If it cannot be
// read, only that key is restored to demo data and a notice is set. Other
// keys are never touched, so (for example) adding events to a browser that
// already has saved tasks keeps those tasks.
function loadKey(key, buildSeed) {
  let value = null;
  try {
    value = readArray(key);
  } catch (error) {
    storageNotice = "Saved data couldn't be read, so the demo data was restored.";
  }
  if (value === null) {
    value = buildSeed();
    localStorage.setItem(key, JSON.stringify(value));
  }
  return value;
}

function getMembers() {
  return loadKey(STORAGE_KEYS.members, buildSeedMembers);
}

function getTasks() {
  return loadKey(STORAGE_KEYS.tasks, buildSeedTasks);
}

function getEvents() {
  return loadKey(STORAGE_KEYS.events, buildSeedEvents);
}

function findMember(memberId) {
  return getMembers().find(function (member) {
    return member.id === memberId;
  });
}

function saveTasks(tasks) {
  localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
}

function createTask(fields) {
  const tasks = getTasks();
  const nextId = tasks.reduce(function (max, task) {
    return Math.max(max, task.id);
  }, 0) + 1;
  const task = {
    id: nextId,
    name: fields.name,
    description: fields.description,
    assigneeId: fields.assigneeId,
    dueDate: fields.dueDate,
    isComplete: false,
    createdAt: new Date().toISOString(),
  };
  tasks.push(task);
  saveTasks(tasks);
  return task;
}

// Each change re-reads storage first, so a task deleted in another tab is
// reported as missing (returns false) instead of being saved back.
function updateTask(taskId, fields) {
  const tasks = getTasks();
  const task = tasks.find(function (t) {
    return t.id === taskId;
  });
  if (!task) {
    return false;
  }
  Object.assign(task, fields);
  saveTasks(tasks);
  return true;
}

function setTaskComplete(taskId, isComplete) {
  return updateTask(taskId, { isComplete: isComplete });
}

function deleteTask(taskId) {
  const tasks = getTasks();
  const remaining = tasks.filter(function (t) {
    return t.id !== taskId;
  });
  saveTasks(remaining);
  return remaining.length < tasks.length;
}

// ---------------------------------------------------------------------------
// Events (PRD Story 11). Only the events key is read or written here, so
// event changes never touch tasks or the roster.
// ---------------------------------------------------------------------------

function saveEvents(events) {
  localStorage.setItem(STORAGE_KEYS.events, JSON.stringify(events));
}

function findEvent(eventId) {
  return getEvents().find(function (event) {
    return event.id === eventId;
  });
}

// `fields` must already be validated (see validateEvent in validation.js).
function createEvent(fields) {
  const events = getEvents();
  const nextId = events.reduce(function (max, event) {
    return Math.max(max, event.id);
  }, 0) + 1;
  const event = {
    id: nextId,
    title: fields.title,
    date: fields.date,
    startTime: fields.startTime,
    endTime: fields.endTime,
    location: fields.location,
    description: fields.description,
  };
  events.push(event);
  saveEvents(events);
  return event;
}

// Re-reads storage first, so an event deleted in another tab is reported as
// missing (returns false) instead of being saved back.
function updateEvent(eventId, fields) {
  const events = getEvents();
  const event = events.find(function (e) {
    return e.id === eventId;
  });
  if (!event) {
    return false;
  }
  Object.assign(event, {
    title: fields.title,
    date: fields.date,
    startTime: fields.startTime,
    endTime: fields.endTime,
    location: fields.location,
    description: fields.description,
  });
  saveEvents(events);
  return true;
}

function deleteEvent(eventId) {
  const events = getEvents();
  const remaining = events.filter(function (e) {
    return e.id !== eventId;
  });
  saveEvents(remaining);
  return remaining.length < events.length;
}

// ---------------------------------------------------------------------------
// Roster (PRD Story 12, §13 Roster). Only the members key (and the member id
// counter) is written here; tasks and events are only ever READ, to check
// the removal rule.
// ---------------------------------------------------------------------------

// Highest member id ever given out. Ids are never reused, so a removed
// member's id can never point at a new member (for example, a saved
// "Viewing as" choice or an old task reference).
const MEMBER_ID_COUNTER_KEY = "clubHub.lastMemberId";

function saveMembers(members) {
  localStorage.setItem(STORAGE_KEYS.members, JSON.stringify(members));
}

// Makes sure the counter is at least `memberId`, so that id is never given
// out again (called before a member is removed).
function rememberMemberId(memberId) {
  const saved = Number(localStorage.getItem(MEMBER_ID_COUNTER_KEY)) || 0;
  if (memberId > saved) {
    localStorage.setItem(MEMBER_ID_COUNTER_KEY, String(memberId));
  }
}

function nextMemberId() {
  const saved = Number(localStorage.getItem(MEMBER_ID_COUNTER_KEY)) || 0;
  // Also look at every id still referenced anywhere, in case the counter is
  // missing (for example, data saved before the counter existed).
  let highest = saved;
  getMembers().forEach(function (member) {
    highest = Math.max(highest, member.id);
  });
  getTasks().forEach(function (task) {
    highest = Math.max(highest, Number(task.assigneeId) || 0);
  });
  const next = highest + 1;
  localStorage.setItem(MEMBER_ID_COUNTER_KEY, String(next));
  return next;
}

function countOfficers(members) {
  return members.filter(function (member) {
    return member.role === "officer";
  }).length;
}

// Tasks (complete or not) assigned to this member.
function tasksAssignedTo(memberId) {
  return getTasks().filter(function (task) {
    return task.assigneeId === memberId;
  });
}

// `fields` must already be validated (see validateMember in validation.js).
function createMember(fields) {
  const member = { id: nextMemberId(), name: fields.name, role: fields.role };
  const members = getMembers();
  members.push(member);
  saveMembers(members);
  return member;
}

// Changes a member's name and/or role. Task assignments use the member's id,
// so they are unchanged. Returns { ok: true } or { ok: false, reason } where
// reason is "not-found" or "last-officer" (the only officer cannot become a
// Member, so the club always keeps at least one officer).
function updateMember(memberId, fields) {
  const members = getMembers();
  const member = members.find(function (m) {
    return m.id === memberId;
  });
  if (!member) {
    return { ok: false, reason: "not-found" };
  }
  if (member.role === "officer" && fields.role !== "officer" && countOfficers(members) === 1) {
    return { ok: false, reason: "last-officer" };
  }
  member.name = fields.name;
  member.role = fields.role;
  saveMembers(members);
  return { ok: true };
}

// Removes a member from the roster. Refused when:
//   "has-tasks"    - they still have assigned tasks (PRD §13 Roster); the
//                    tasks must be reassigned or deleted first
//   "last-officer" - they are the only officer
//   "not-found"    - they are not on the roster
// Returns { ok: true } or { ok: false, reason, taskCount }.
function removeMember(memberId) {
  const members = getMembers();
  const member = members.find(function (m) {
    return m.id === memberId;
  });
  if (!member) {
    return { ok: false, reason: "not-found", taskCount: 0 };
  }
  const taskCount = tasksAssignedTo(memberId).length;
  if (taskCount > 0) {
    return { ok: false, reason: "has-tasks", taskCount: taskCount };
  }
  if (member.role === "officer" && countOfficers(members) === 1) {
    return { ok: false, reason: "last-officer", taskCount: 0 };
  }
  rememberMemberId(memberId);
  saveMembers(members.filter(function (m) {
    return m.id !== memberId;
  }));
  return { ok: true, taskCount: 0 };
}
