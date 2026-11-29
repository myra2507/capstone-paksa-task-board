// Date helpers. Due dates are calendar dates stored as "YYYY-MM-DD" text.
// "Today" is the browser's local date, not UTC (PRD §10, architecture §8).

function toLocalISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function todayLocalISO() {
  return toLocalISODate(new Date());
}

function localDateFromToday(dayOffset) {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  return toLocalISODate(date);
}

// Overdue applies only to incomplete tasks (architecture assumption 4).
function isOverdue(task) {
  return Boolean(task.dueDate) && !task.isComplete && task.dueDate < todayLocalISO();
}

// Builds the date from its parts so it is never shifted by a time zone.
function formatDueDate(isoDate) {
  const parts = isoDate.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// Dated tasks first (earliest first), then undated tasks; ties by creation.
function compareTasks(a, b) {
  if (a.dueDate && !b.dueDate) return -1;
  if (!a.dueDate && b.dueDate) return 1;
  if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.id - b.id;
}

// ---------------------------------------------------------------------------
// Events (PRD Story 3, §10 Events). Event dates are "YYYY-MM-DD" text and
// optional times are "HH:MM" (24-hour) text; "" means not provided.
// ---------------------------------------------------------------------------

// An upcoming event is dated today or later, using the LOCAL date (PRD §10).
// Past events are not upcoming. Today's events are upcoming.
function isUpcomingEvent(event) {
  return Boolean(event.date) && event.date >= todayLocalISO();
}

// Earliest date first. On the same date: events with a start time first,
// earliest time first, then events without a time (ARCH §9 assumption 5);
// then by id so the order is always the same.
function compareEvents(a, b) {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  if (a.startTime && !b.startTime) return -1;
  if (!a.startTime && b.startTime) return 1;
  if (a.startTime !== b.startTime) return a.startTime < b.startTime ? -1 : 1;
  return a.id - b.id;
}

// The events shown in Upcoming Events: today or later, in chronological order.
// Returns a new array; the input is not changed.
function getUpcomingEvents(events) {
  return events.filter(isUpcomingEvent).sort(compareEvents);
}

// Event dates include the weekday, e.g. "Sun, Nov 29, 2026". Built from the
// date's parts so it is never shifted by a time zone.
function formatEventDate(isoDate) {
  const parts = isoDate.split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// "18:30" -> "6:30 PM". Formatted by hand so the text is the same in
// every browser.
function formatTime(hhmm) {
  const parts = hhmm.split(":").map(Number);
  const hour12 = parts[0] % 12 === 0 ? 12 : parts[0] % 12;
  const suffix = parts[0] < 12 ? "AM" : "PM";
  return hour12 + ":" + String(parts[1]).padStart(2, "0") + " " + suffix;
}

// Optional time text for an event, or "" when no time was provided.
function formatEventTime(event) {
  if (event.startTime && event.endTime) {
    return formatTime(event.startTime) + " – " + formatTime(event.endTime);
  }
  if (event.startTime) return formatTime(event.startTime);
  if (event.endTime) return "Ends " + formatTime(event.endTime);
  return "";
}
