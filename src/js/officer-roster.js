// Officer roster management: add members, edit names, change roles, remove
// members (PRD Story 12, §13 Roster). Officers-only is enforced by this page
// only; without login it is not real access control (architecture §6). The
// role is re-checked before every change, in case "Viewing as" was changed
// in another tab.

const form = document.getElementById("member-form");
const formHeading = document.getElementById("form-heading");
const saveButton = document.getElementById("save-button");
const cancelButton = document.getElementById("cancel-button");
const pageMessage = document.getElementById("page-message");
const tableBody = document.querySelector("#roster tbody");

const formFields = {
  name: { input: document.getElementById("member-name"), error: document.getElementById("member-name-error") },
  role: { input: document.getElementById("member-role"), error: document.getElementById("member-role-error") },
};

// Id of the member being edited, or null when the form adds a new member.
let editingMemberId = null;

function taskCountText(count) {
  return count === 1 ? "1 assigned task" : count + " assigned tasks";
}

function cell(text, className) {
  const td = document.createElement("td");
  td.textContent = text;
  if (className) {
    td.className = className;
  }
  return td;
}

function buildMemberRow(member, current) {
  const row = document.createElement("tr");
  row.dataset.memberId = String(member.id);

  const isYou = current && current.id === member.id;
  row.appendChild(cell(member.name + (isYou ? " (you)" : ""), "member-name"));
  row.appendChild(cell(roleLabel(member), "member-role"));
  row.appendChild(cell(String(tasksAssignedTo(member.id).length), "member-task-count"));

  const actions = document.createElement("td");
  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.className = "edit-member";
  editButton.textContent = "Edit";
  editButton.addEventListener("click", function () {
    startEditing(member);
  });
  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "remove-member";
  removeButton.textContent = "Remove";
  removeButton.addEventListener("click", function () {
    confirmRemove(member);
  });
  actions.append(editButton, removeButton);
  row.appendChild(actions);

  return row;
}

function renderRoster() {
  const current = getCurrentMember();
  tableBody.replaceChildren();
  getMembers().forEach(function (member) {
    tableBody.appendChild(buildMemberRow(member, current));
  });
}

function clearErrors() {
  Object.values(formFields).forEach(function (field) {
    field.input.removeAttribute("aria-invalid");
    field.error.textContent = "";
  });
}

function showErrors(errors) {
  clearErrors();
  Object.keys(errors).forEach(function (name) {
    formFields[name].input.setAttribute("aria-invalid", "true");
    formFields[name].error.textContent = errors[name];
  });
  return Object.keys(errors).length === 0;
}

function resetForm() {
  editingMemberId = null;
  form.reset();
  clearErrors();
  formHeading.textContent = "Add member";
  saveButton.textContent = "Add member";
  cancelButton.hidden = true;
}

function startEditing(member) {
  if (!requireOfficer()) return;
  resetForm();
  editingMemberId = member.id;
  formHeading.textContent = "Edit member";
  saveButton.textContent = "Save changes";
  formFields.name.input.value = member.name;
  formFields.role.input.value = member.role;
  cancelButton.hidden = false;
  pageMessage.textContent = "";
  formFields.name.input.focus();
}

function lastOfficerText(name, action) {
  return name + " is the only officer, so " + action + ". Make another member an officer first.";
}

function confirmRemove(member) {
  if (!requireOfficer()) return;

  // Explain a refusal straight away, without asking for confirmation first.
  const taskCount = tasksAssignedTo(member.id).length;
  if (taskCount > 0) {
    pageMessage.textContent =
      member.name + " can't be removed because they still have " + taskCountText(taskCount) +
      ". Reassign or delete those tasks on the Manage tasks page first.";
    return;
  }
  if (member.role === "officer" && countOfficers(getMembers()) === 1) {
    pageMessage.textContent = lastOfficerText(member.name, "they can't be removed");
    return;
  }

  if (!window.confirm('Remove "' + member.name + '" from the roster? This cannot be undone.')) {
    return;
  }
  // removeMember checks the same rules again against the latest saved data.
  const result = removeMember(member.id);
  if (result.ok) {
    pageMessage.textContent = member.name + " was removed from the roster.";
    if (editingMemberId === member.id) {
      resetForm();
    }
  } else if (result.reason === "has-tasks") {
    pageMessage.textContent =
      member.name + " can't be removed because they still have " + taskCountText(result.taskCount) +
      ". Reassign or delete those tasks on the Manage tasks page first.";
  } else if (result.reason === "last-officer") {
    pageMessage.textContent = lastOfficerText(member.name, "they can't be removed");
  } else {
    pageMessage.textContent = "This member is no longer on the roster. They may have been removed in another tab.";
  }
  // Removing yourself (when another officer exists) ends officer access.
  if (requireOfficer()) {
    renderRoster();
  }
}

form.addEventListener("submit", function (submitEvent) {
  submitEvent.preventDefault();
  if (!requireOfficer()) return;

  const result = validateMember(
    { name: formFields.name.input.value, role: formFields.role.input.value },
    getMembers(),
    editingMemberId
  );
  if (!showErrors(result.errors)) {
    pageMessage.textContent = "The member was not saved. Fix the marked fields.";
    return;
  }

  if (editingMemberId === null) {
    createMember(result.fields);
    pageMessage.textContent = result.fields.name + " was added to the roster.";
  } else {
    const update = updateMember(editingMemberId, result.fields);
    if (update.ok) {
      pageMessage.textContent = "Changes to " + result.fields.name + " were saved.";
    } else if (update.reason === "last-officer") {
      showErrors({ role: lastOfficerText(result.fields.name, "their role can't be changed to Member") });
      pageMessage.textContent = "The member was not saved. Fix the marked fields.";
      return;
    } else {
      pageMessage.textContent = "This member is no longer on the roster. They may have been removed in another tab.";
    }
  }
  resetForm();
  // Changing your own role to Member ends officer access.
  if (requireOfficer()) {
    renderRoster();
  }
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
    renderRoster();
  }
  showStorageNotice();
}

init();
