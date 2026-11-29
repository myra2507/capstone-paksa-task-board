// Officer event management: create, list all, edit, delete (PRD Story 11).
// Officers-only is enforced by this page only; without login it is not real
// access control (architecture §6). The role is re-checked before every
// change, in case "Viewing as" was changed in another tab.

const form = document.getElementById("event-form");
const formHeading = document.getElementById("form-heading");
const cancelButton = document.getElementById("cancel-button");
const pageMessage = document.getElementById("page-message");
const table = document.getElementById("all-events");
const tableBody = table.querySelector("tbody");
const emptyMessage = document.getElementById("all-events-empty");

// Each form field, keyed by the event field it edits. Fields with an
// `error` element can show a validation message.
const formFields = {
  title: { input: document.getElementById("event-title"), error: document.getElementById("event-title-error") },
  date: { input: document.getElementById("event-date"), error: document.getElementById("event-date-error") },
  startTime: { input: document.getElementById("event-start-time"), error: document.getElementById("event-start-time-error") },
  endTime: { input: document.getElementById("event-end-time"), error: document.getElementById("event-end-time-error") },
  location: { input: document.getElementById("event-location") },
  description: { input: document.getElementById("event-description") },
};

// Id of the event being edited, or null when the form creates a new event.
let editingEventId = null;

function cell(text, className) {
  const td = document.createElement("td");
  td.textContent = text;
  if (className) {
    td.className = className;
  }
  return td;
}

function buildEventRow(event) {
  const row = document.createElement("tr");
  row.dataset.eventId = String(event.id);

  row.appendChild(cell(event.title, "event-title"));

  const date = cell(formatEventDate(event.date), "event-date");
  if (!isUpcomingEvent(event)) {
    const past = document.createElement("span");
    past.className = "past-label";
    past.textContent = "Past";
    date.appendChild(past);
  }
  row.appendChild(date);

  row.appendChild(cell(formatEventTime(event), "event-time"));
  row.appendChild(cell(event.location, "event-location"));
  row.appendChild(cell(event.description, "event-description"));

  const actions = document.createElement("td");
  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.className = "edit-event";
  editButton.textContent = "Edit";
  editButton.addEventListener("click", function () {
    startEditing(event);
  });
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "delete-event";
  deleteButton.textContent = "Delete";
  deleteButton.addEventListener("click", function () {
    confirmDelete(event);
  });
  actions.append(editButton, deleteButton);
  row.appendChild(actions);

  return row;
}

// Officers see every event, past ones included, earliest first.
function renderAllEvents() {
  const events = getEvents().slice().sort(compareEvents);
  tableBody.replaceChildren();
  events.forEach(function (event) {
    tableBody.appendChild(buildEventRow(event));
  });
  table.hidden = events.length === 0;
  emptyMessage.textContent = events.length === 0 ? "No events yet." : "";
}

function clearErrors() {
  Object.values(formFields).forEach(function (field) {
    field.input.removeAttribute("aria-invalid");
    if (field.error) {
      field.error.textContent = "";
    }
  });
}

function readFormValues() {
  const values = {};
  Object.keys(formFields).forEach(function (name) {
    values[name] = formFields[name].input.value;
  });
  return values;
}

// Marks each field that has an error. Returns true if there were none.
function showErrors(errors) {
  clearErrors();
  Object.keys(errors).forEach(function (name) {
    const field = formFields[name];
    field.input.setAttribute("aria-invalid", "true");
    field.error.textContent = errors[name];
  });
  return Object.keys(errors).length === 0;
}

function resetForm() {
  editingEventId = null;
  form.reset();
  clearErrors();
  formHeading.textContent = "Create event";
  cancelButton.hidden = true;
}

function startEditing(event) {
  if (!requireOfficer()) return;
  resetForm();
  editingEventId = event.id;
  formHeading.textContent = "Edit event";
  Object.keys(formFields).forEach(function (name) {
    formFields[name].input.value = event[name] || "";
  });
  cancelButton.hidden = false;
  pageMessage.textContent = "";
  formFields.title.input.focus();
}

function confirmDelete(event) {
  if (!requireOfficer()) return;
  if (!window.confirm('Delete the event "' + event.title + '"? This cannot be undone.')) {
    return;
  }
  deleteEvent(event.id);
  if (editingEventId === event.id) {
    resetForm();
  }
  pageMessage.textContent = "Event deleted.";
  renderAllEvents();
}

// Message after saving, noting when the event will not be on the hub.
function savedMessage(verb, fields) {
  if (isUpcomingEvent(fields)) {
    return "Event " + verb + ".";
  }
  return "Event " + verb + ". Its date is before today, so it won't appear in Upcoming Events.";
}

form.addEventListener("submit", function (submitEvent) {
  submitEvent.preventDefault();
  if (!requireOfficer()) return;

  const result = validateEvent(readFormValues());
  if (!showErrors(result.errors)) {
    pageMessage.textContent = "The event was not saved. Fix the marked fields.";
    return;
  }

  if (editingEventId === null) {
    createEvent(result.fields);
    pageMessage.textContent = savedMessage("created", result.fields);
  } else if (updateEvent(editingEventId, result.fields)) {
    pageMessage.textContent = savedMessage("updated", result.fields);
  } else {
    pageMessage.textContent = "This event no longer exists. It may have been deleted in another tab.";
  }
  resetForm();
  renderAllEvents();
});

cancelButton.addEventListener("click", function () {
  resetForm();
  pageMessage.textContent = "";
});

// Shows the "Officers only" message and hides the management area unless
// the current demo user is an officer. Returns true for an officer.
function requireOfficer() {
  const current = getCurrentMember();
  document.getElementById("viewing-as-text").textContent = current
    ? "Viewing as: " + current.name + " (" + roleLabel(current) + ")"
    : "Viewing as: nobody chosen";
  const officer = isOfficer(current);
  document.getElementById("officers-only").hidden = officer;
  document.getElementById("officer-area").hidden = !officer;
  return officer;
}

function init() {
  if (requireOfficer()) {
    renderAllEvents();
  }
  showStorageNotice();
}

init();
