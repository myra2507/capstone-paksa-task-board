// Form validation that does not depend on the page, so it can be tested
// without a browser.

// True only for a real calendar date written as "YYYY-MM-DD"
// (rejects "2026-02-30", "2026-13-01", "11/29/2026", "abc").
function isValidISODate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }
  const parts = text.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return (
    date.getFullYear() === parts[0] &&
    date.getMonth() === parts[1] - 1 &&
    date.getDate() === parts[2]
  );
}

// True only for a 24-hour time written as "HH:MM" (what <input type="time"> gives).
function isValidTime(text) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(text);
}

// Checks the event form (PRD Story 11).
//   Required: title, date.   Optional: start/end time, location, description.
// Returns { fields, errors }. `errors` maps a field name to a message and is
// empty when the event can be saved. Text fields are trimmed; optional
// fields that were left empty are saved as "".
function validateEvent(input) {
  const fields = {
    title: String(input.title || "").trim(),
    date: String(input.date || "").trim(),
    startTime: String(input.startTime || "").trim(),
    endTime: String(input.endTime || "").trim(),
    location: String(input.location || "").trim(),
    description: String(input.description || "").trim(),
  };
  const errors = {};

  if (!fields.title) {
    errors.title = "Event title is required.";
  }
  if (!fields.date) {
    errors.date = "Event date is required.";
  } else if (!isValidISODate(fields.date)) {
    errors.date = "Enter a real calendar date.";
  }
  if (fields.startTime && !isValidTime(fields.startTime)) {
    errors.startTime = "Enter a valid start time.";
  }
  if (fields.endTime && !isValidTime(fields.endTime)) {
    errors.endTime = "Enter a valid end time.";
  }
  // Assumption (the PRD does not say): an event cannot end before it starts.
  if (!errors.startTime && !errors.endTime && fields.startTime && fields.endTime &&
      fields.endTime <= fields.startTime) {
    errors.endTime = "End time must be after the start time.";
  }

  return { fields: fields, errors: errors };
}

// Checks the roster form (PRD Story 12).
//   Required: name; role must be "member" or "officer".
// `members` is the current roster and `editingId` is the id of the member
// being edited (or null when adding), so a member can keep their own name.
// Assumption (the PRD does not say): two roster members cannot have the same
// name, because the "Viewing as" picker and assignee list show names only.
// Returns { fields, errors } like validateEvent.
function validateMember(input, members, editingId) {
  const fields = {
    name: String(input.name || "").trim().replace(/\s+/g, " "),
    role: String(input.role || ""),
  };
  const errors = {};

  if (!fields.name) {
    errors.name = "Member name is required.";
  } else {
    const taken = (members || []).some(function (member) {
      return member.id !== editingId && member.name.toLowerCase() === fields.name.toLowerCase();
    });
    if (taken) {
      errors.name = "A member named " + fields.name + " is already on the roster.";
    }
  }
  if (fields.role !== "member" && fields.role !== "officer") {
    errors.role = "Choose a role: Member or Officer.";
  }

  return { fields: fields, errors: errors };
}

// Checks the task form (PRD Story 7, Story 10).
//   Required: name; exactly one assignee who is on the current roster.
//   Optional: description, due date (a calendar date; past dates allowed,
//   PRD §10 "Officers may assign a due date that is already in the past").
// `members` is the current roster. Returns { fields, errors } like validateEvent.
function validateTask(input, members) {
  const assigneeId = Number(input.assigneeId);
  const fields = {
    name: String(input.name || "").trim(),
    assigneeId: assigneeId,
    description: String(input.description || "").trim(),
    dueDate: String(input.dueDate || "").trim(),
  };
  const errors = {};

  if (!fields.name) {
    errors.name = "Task name is required.";
  }
  const onRoster = (members || []).some(function (member) {
    return member.id === assigneeId;
  });
  if (!assigneeId || !onRoster) {
    errors.assigneeId = "Choose an assignee.";
  }
  if (fields.dueDate && !isValidISODate(fields.dueDate)) {
    errors.dueDate = "Enter a real calendar date.";
  }

  return { fields: fields, errors: errors };
}
