// Main hub: demo-user picker, My Tasks, and Upcoming Events
// (PRD Stories 1, 2, 3, 4, 9).

const picker = document.getElementById("viewing-as");
const officerLinks = document.querySelectorAll(".officer-only");
const taskList = document.getElementById("my-tasks");
const emptyMessage = document.getElementById("my-tasks-empty");
const taskMessage = document.getElementById("task-message");
const eventList = document.getElementById("upcoming-events");
const eventsEmpty = document.getElementById("events-empty");

function renderPicker() {
  const current = getCurrentMember();
  getMembers().forEach(function (member) {
    const option = document.createElement("option");
    option.value = String(member.id);
    option.textContent = member.name + " (" + roleLabel(member) + ")";
    picker.appendChild(option);
  });
  picker.value = current ? String(current.id) : "";
}

function buildTaskItem(task, current) {
  const item = document.createElement("li");
  item.className = "task" + (task.isComplete ? " task-complete" : "");
  item.dataset.taskId = String(task.id);

  const name = document.createElement("h3");
  name.className = "task-name";
  name.textContent = task.name;
  item.appendChild(name);

  const details = document.createElement("p");
  details.className = "task-details";

  const status = document.createElement("span");
  status.className = "task-status " + (task.isComplete ? "status-complete" : "status-open");
  status.textContent = task.isComplete ? "Complete" : "Not complete";
  details.appendChild(status);

  if (isOverdue(task)) {
    const overdue = document.createElement("span");
    overdue.className = "overdue";
    overdue.textContent = "Overdue";
    details.appendChild(overdue);
  }

  const due = document.createElement("span");
  due.className = "task-due";
  due.textContent = task.dueDate ? "Due " + formatDueDate(task.dueDate) : "No due date";
  details.appendChild(due);

  const assignee = document.createElement("span");
  assignee.className = "task-assignee";
  assignee.textContent = "Assigned to: " + current.name + " (you)";
  details.appendChild(assignee);

  item.appendChild(details);

  if (task.description) {
    const description = document.createElement("p");
    description.className = "task-description";
    description.textContent = task.description;
    item.appendChild(description);
  }

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "toggle-complete";
  toggle.textContent = task.isComplete ? "Mark incomplete" : "Mark complete";
  toggle.addEventListener("click", function () {
    toggleComplete(task);
  });
  item.appendChild(toggle);

  return item;
}

// `task` is the task as it was drawn; the button promised to change it to
// !task.isComplete. The saved task is re-read first, so a task reassigned
// or "Viewing as" changed in another tab is not changed by mistake.
function toggleComplete(task) {
  const current = getCurrentMember();
  const saved = getTasks().find(function (t) {
    return t.id === task.id;
  });
  if (!saved) {
    taskMessage.textContent = "This task no longer exists. It may have been deleted.";
  } else if (!current || saved.assigneeId !== current.id) {
    // A member can only change completion on their own task (Story 9).
    taskMessage.textContent = "You can only mark your own tasks complete.";
  } else {
    setTaskComplete(task.id, !task.isComplete);
    taskMessage.textContent = "";
  }
  renderTasksSection();
}

function renderMyTasks() {
  const current = getCurrentMember();
  officerLinks.forEach(function (link) {
    link.hidden = !isOfficer(current);
  });
  taskList.replaceChildren();

  if (!current) {
    emptyMessage.textContent = "Choose who you're viewing as to see your tasks.";
    return;
  }

  // Members only ever see their own tasks here (Stories 1 and 4).
  const myTasks = tasksAssignedTo(current.id).sort(compareTasks);

  emptyMessage.textContent = myTasks.length === 0 ? "You have no assigned tasks." : "";
  myTasks.forEach(function (task) {
    taskList.appendChild(buildTaskItem(task, current));
  });
}

function buildEventItem(event) {
  const item = document.createElement("li");
  item.className = "event";
  item.dataset.eventId = String(event.id);

  const title = document.createElement("h3");
  title.className = "event-title";
  title.textContent = event.title;
  item.appendChild(title);

  const details = document.createElement("p");
  details.className = "event-details";

  const date = document.createElement("span");
  date.className = "event-date";
  date.textContent = formatEventDate(event.date);
  details.appendChild(date);

  // Optional details are shown only when provided (PRD Story 3).
  const timeText = formatEventTime(event);
  if (timeText) {
    const time = document.createElement("span");
    time.className = "event-time";
    time.textContent = timeText;
    details.appendChild(time);
  }
  if (event.location) {
    const location = document.createElement("span");
    location.className = "event-location";
    location.textContent = event.location;
    details.appendChild(location);
  }
  item.appendChild(details);

  if (event.description) {
    const description = document.createElement("p");
    description.className = "event-description";
    description.textContent = event.description;
    item.appendChild(description);
  }

  return item;
}

// Upcoming Events shows every club event dated today or later, earliest
// first, for everyone, whether or not a member is chosen (PRD Story 3, §10).
function renderUpcomingEvents() {
  eventList.replaceChildren();
  const upcoming = getUpcomingEvents(getEvents());
  eventsEmpty.textContent = upcoming.length === 0 ? "There are no upcoming events." : "";
  upcoming.forEach(function (event) {
    eventList.appendChild(buildEventItem(event));
  });
}

// Each section renders on its own. If one section fails, it shows its own
// message and the other section still renders (PRD Story 4, §10 Main Hub).
function renderSection(render, messageElement, failureText) {
  try {
    render();
  } catch (error) {
    messageElement.textContent = failureText;
  }
}

function renderTasksSection() {
  renderSection(renderMyTasks, emptyMessage, "Your tasks couldn't be shown. Try refreshing the page.");
}

function renderEventsSection() {
  renderSection(renderUpcomingEvents, eventsEmpty, "Upcoming events couldn't be shown. Try refreshing the page.");
}

picker.addEventListener("change", function () {
  setCurrentMemberId(Number(picker.value));
  taskMessage.textContent = "";
  renderTasksSection();
});

renderPicker();
renderTasksSection();
renderEventsSection();
// After every key has been read, so a restored key of any kind is reported.
showStorageNotice();
