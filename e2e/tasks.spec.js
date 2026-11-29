// Browser tests for the task stories: Story 1 (View Assigned Tasks),
// Story 2 (View Task Due Dates), Story 7 (Assign Tasks), Story 9 (Mark Task
// Complete), Story 10 (Edit, Reassign, or Delete Tasks), plus PRD §13 Task
// Visibility, Due Dates, Reassignment, and Empty Sections break tests.
// Source: docs/02-prd.md.
//
// Seed data (relative to the day it is created): Jordan has "Send event recap
// email" (due 2 days ago), "Reserve room for general meeting" (due in 5
// days), "Update club bulletin board" (no due date). Avery has "Order snacks
// for social" (complete, due in 3 days). Morgan has "Draft budget proposal"
// (due in 14 days). Sam has no tasks.
const { test, expect, viewAs, localDate, hubTaskNames } = require("./helpers");

// Match the task NAME exactly (hasText alone also matches "Undated task" for "Dated task").
const exactName = (name) => new RegExp("^" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$");
const hubTask = (page, name) =>
  page.locator("#my-tasks .task").filter({ has: page.locator(".task-name", { hasText: exactName(name) }) });
const taskRow = (page, name) =>
  page.locator("#all-tasks tbody tr").filter({ has: page.locator(".task-name", { hasText: exactName(name) }) });
const rowCount = (page) => page.locator("#all-tasks tbody tr").count();
const savedTasks = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("clubHub.tasks")));
const formatDue = (page, offset) => page.evaluate((n) => formatDueDate(localDateFromToday(n)), offset);

async function openTasksAs(page, label) {
  await viewAs(page, label || "Avery (Officer)");
  await page.click("#officer-link");
  await expect(page.locator("#officer-area")).toBeVisible();
}

async function fillTask(page, values) {
  if ("name" in values) await page.fill("#task-name", values.name);
  if ("assignee" in values) await page.selectOption("#task-assignee", values.assignee ? { label: values.assignee } : "");
  if ("description" in values) await page.fill("#task-description", values.description);
  if ("dueDate" in values) await page.fill("#task-due-date", values.dueDate);
}

// Switches "Viewing as" in a second tab (the demo user is shared by tabs).
async function switchUserInOtherTab(context, label) {
  const other = await context.newPage();
  await other.goto("/");
  await other.selectOption("#viewing-as", { label: label });
  await other.close();
}

// ---------------------------------------------------------------------------
// Story 1 — View Assigned Tasks
// ---------------------------------------------------------------------------

test.describe("Story 1 — members see only their own tasks", () => {
  test("TK-1 each member's My Tasks shows exactly their own tasks and none of anyone else's", async ({ page }) => {
    await viewAs(page, "Jordan (Member)");
    expect((await hubTaskNames(page)).sort()).toEqual([
      "Reserve room for general meeting",
      "Send event recap email",
      "Update club bulletin board",
    ]);
    await expect(page.locator("#my-tasks .task-assignee")).toHaveText(Array(3).fill("Assigned to: Jordan (you)"));

    await page.selectOption("#viewing-as", { label: "Avery (Officer)" });
    expect(await hubTaskNames(page)).toEqual(["Order snacks for social"]);
    await page.selectOption("#viewing-as", { label: "Morgan (Officer)" });
    expect(await hubTaskNames(page)).toEqual(["Draft budget proposal"]);
  });

  test("TK-2 a member with no tasks sees 'You have no assigned tasks.'; nobody chosen sees a prompt", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#my-tasks-empty")).toHaveText("Choose who you're viewing as to see your tasks.");
    expect(await hubTaskNames(page)).toEqual([]);
    await page.selectOption("#viewing-as", { label: "Sam (Member)" });
    await expect(page.locator("#my-tasks-empty")).toHaveText("You have no assigned tasks.");
    expect(await hubTaskNames(page)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Story 2 — View Task Due Dates
// ---------------------------------------------------------------------------

test.describe("Story 2 — due dates", () => {
  test("TK-3 My Tasks shows due dates earliest first, undated last, Overdue only on the past-due task, and no times", async ({ page }) => {
    await viewAs(page, "Jordan (Member)");
    expect(await hubTaskNames(page)).toEqual([
      "Send event recap email",
      "Reserve room for general meeting",
      "Update club bulletin board",
    ]);
    await expect(page.locator("#my-tasks .task-due")).toHaveText([
      "Due " + (await formatDue(page, -2)),
      "Due " + (await formatDue(page, 5)),
      "No due date",
    ]);
    await expect(hubTask(page, "Send event recap email").locator(".overdue")).toHaveText("Overdue");
    await expect(page.locator("#my-tasks .overdue")).toHaveCount(1);
    for (const text of await page.locator("#my-tasks .task-due").allTextContents()) {
      expect(text).not.toMatch(/\d:\d|AM|PM/);
    }
  });

  test("TK-4 a chosen due date shows as that exact date on both pages; a task without one shows 'No due date'", async ({ page }) => {
    await openTasksAs(page);
    await fillTask(page, { name: "Dated task", assignee: "Sam (Member)", dueDate: "2027-03-05" });
    await page.click("#save-button");
    await fillTask(page, { name: "Undated task", assignee: "Sam (Member)" });
    await page.click("#save-button");
    await expect(taskRow(page, "Dated task").locator(".task-due")).toHaveText("Mar 5, 2027");
    await expect(taskRow(page, "Undated task").locator(".task-due")).toHaveText("No due date");

    await viewAs(page, "Sam (Member)");
    await expect(hubTask(page, "Dated task").locator(".task-due")).toHaveText("Due Mar 5, 2027");
    await expect(hubTask(page, "Undated task").locator(".task-due")).toHaveText("No due date");
    expect(await hubTaskNames(page)).toEqual(["Dated task", "Undated task"]);
    const undated = (await savedTasks(page)).find((t) => t.name === "Undated task");
    expect(undated.dueDate).toBe("");
  });

  test("TK-5 a task can be given a past due date; it is labeled Overdue until completed", async ({ page }) => {
    await openTasksAs(page);
    await fillTask(page, { name: "Late task", assignee: "Sam (Member)", dueDate: await localDate(page, -3) });
    await page.click("#save-button");
    await expect(page.locator("#page-message")).toHaveText("Task created.");
    await expect(taskRow(page, "Late task").locator(".overdue")).toHaveText("Overdue");
    await viewAs(page, "Sam (Member)");
    await expect(hubTask(page, "Late task").locator(".overdue")).toHaveText("Overdue");
    await hubTask(page, "Late task").locator(".toggle-complete").click();
    await expect(hubTask(page, "Late task").locator(".overdue")).toHaveCount(0);
    await expect(hubTask(page, "Late task").locator(".task-status")).toHaveText("Complete");
  });
});

// ---------------------------------------------------------------------------
// Story 7 — Assign Tasks
// ---------------------------------------------------------------------------

test.describe("Story 7 — officers assign tasks", () => {
  test("TK-6 an officer can assign a task to themselves and to another officer; each sees it", async ({ page }) => {
    await openTasksAs(page);
    await fillTask(page, { name: "Avery's own task", assignee: "Avery (Officer)" });
    await page.click("#save-button");
    await fillTask(page, { name: "Task for Morgan", assignee: "Morgan (Officer)" });
    await page.click("#save-button");
    await expect(taskRow(page, "Avery's own task").locator(".task-assignee")).toHaveText("Avery");
    await expect(taskRow(page, "Task for Morgan").locator(".task-assignee")).toHaveText("Morgan");

    await viewAs(page, "Avery (Officer)");
    expect(await hubTaskNames(page)).toContain("Avery's own task");
    expect(await hubTaskNames(page)).not.toContain("Task for Morgan");
    await page.selectOption("#viewing-as", { label: "Morgan (Officer)" });
    expect(await hubTaskNames(page)).toContain("Task for Morgan");
  });

  test("TK-7 the assignee is chosen from the current roster, one person only", async ({ page }) => {
    await openTasksAs(page);
    await expect(page.locator("#task-assignee")).not.toHaveAttribute("multiple", /.*/);
    await expect(page.locator("#task-assignee option")).toHaveText([
      "Choose a member",
      "Avery (Officer)",
      "Morgan (Officer)",
      "Jordan (Member)",
      "Sam (Member)",
    ]);
  });

  test("TK-8 a task with only a name and assignee is saved, starts Not complete, and is kept after refresh", async ({ page }) => {
    await openTasksAs(page);
    await fillTask(page, { name: "Minimal task", assignee: "Jordan (Member)" });
    await page.click("#save-button");
    await expect(page.locator("#page-message")).toHaveText("Task created.");
    await expect(page.locator("#task-name")).toHaveValue("");
    await page.reload();
    await expect(taskRow(page, "Minimal task").locator(".task-status")).toHaveText("Not complete");
    await expect(taskRow(page, "Minimal task").locator(".task-description")).toHaveText("");
  });

  test("TK-9 empty form: name AND assignee are each identified; nothing is saved", async ({ page }) => {
    await openTasksAs(page);
    const before = await rowCount(page);
    await page.click("#save-button");
    await expect(page.locator("#task-name-error")).toHaveText("Task name is required.");
    await expect(page.locator("#task-assignee-error")).toHaveText("Choose an assignee.");
    await expect(page.locator("#task-name")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#task-assignee")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#page-message")).toHaveText("The task was not saved. Fix the marked fields.");
    await page.reload();
    expect(await rowCount(page)).toBe(before);
  });

  test("TK-10 name but no assignee: only the assignee is identified and the name is kept", async ({ page }) => {
    await openTasksAs(page);
    const before = await rowCount(page);
    await fillTask(page, { name: "Make flyers" });
    await page.click("#save-button");
    await expect(page.locator("#task-assignee-error")).toHaveText("Choose an assignee.");
    await expect(page.locator("#task-name-error")).toBeHidden();
    await expect(page.locator("#task-name")).toHaveValue("Make flyers");
    expect(await rowCount(page)).toBe(before);
  });

  test("TK-11 assignee but a blank (spaces-only) name: only the name is identified", async ({ page }) => {
    await openTasksAs(page);
    const before = await rowCount(page);
    await fillTask(page, { name: "   ", assignee: "Jordan (Member)" });
    await page.click("#save-button");
    await expect(page.locator("#task-name-error")).toHaveText("Task name is required.");
    await expect(page.locator("#task-assignee-error")).toBeHidden();
    expect(await rowCount(page)).toBe(before);
  });
});

// ---------------------------------------------------------------------------
// Story 9 — Mark Task Complete
// ---------------------------------------------------------------------------

test.describe("Story 9 — members complete their own tasks", () => {
  test("TK-12 a member marks their own task complete; it is clearly marked, stays in place, survives refresh, and can be undone", async ({ page }) => {
    await viewAs(page, "Jordan (Member)");
    const order = await hubTaskNames(page);
    const task = hubTask(page, "Update club bulletin board");
    await task.locator(".toggle-complete").click();
    await expect(task.locator(".task-status")).toHaveText("Complete");
    await expect(task).toHaveClass(/task-complete/);
    await expect(task.locator(".toggle-complete")).toHaveText("Mark incomplete");
    expect(await hubTaskNames(page)).toEqual(order);

    await page.reload();
    await expect(hubTask(page, "Update club bulletin board").locator(".task-status")).toHaveText("Complete");
    await hubTask(page, "Update club bulletin board").locator(".toggle-complete").click();
    await page.reload();
    await expect(hubTask(page, "Update club bulletin board").locator(".task-status")).toHaveText("Not complete");
  });

  test("TK-13 completion shows on the officer page, and the officer page offers no complete control", async ({ page }) => {
    await viewAs(page, "Jordan (Member)");
    await hubTask(page, "Reserve room for general meeting").locator(".toggle-complete").click();
    await openTasksAs(page);
    await expect(taskRow(page, "Reserve room for general meeting").locator(".task-status")).toHaveText("Complete");
    await expect(page.locator("#all-tasks .toggle-complete")).toHaveCount(0);
  });

  test("TK-14 a member's hub only has complete buttons for their own tasks", async ({ page }) => {
    await viewAs(page, "Jordan (Member)");
    await expect(page.locator("#my-tasks .toggle-complete")).toHaveCount(3);
    for (const other of ["Order snacks for social", "Draft budget proposal"]) {
      await expect(page.getByText(other)).toHaveCount(0);
    }
  });

  test("TK-15 a task reassigned to someone else in another tab cannot be completed from the old member's open hub", async ({ page, context }) => {
    await viewAs(page, "Jordan (Member)");
    const officerTab = await context.newPage();
    await officerTab.goto("/");
    await officerTab.selectOption("#viewing-as", { label: "Avery (Officer)" });
    await officerTab.goto("/officer-tasks.html");
    await officerTab.locator("#all-tasks tbody tr", { hasText: "Reserve room for general meeting" }).locator(".edit-task").click();
    await officerTab.selectOption("#task-assignee", { label: "Sam (Member)" });
    await officerTab.click("#save-button");
    await officerTab.close();
    // "Viewing as" is shared, so switch the shared choice back to Jordan.
    await page.evaluate(() => localStorage.setItem("clubHub.currentMemberId", "3"));

    await hubTask(page, "Reserve room for general meeting").locator(".toggle-complete").click();
    await expect(page.locator("#task-message")).toHaveText("You can only mark your own tasks complete.");
    const task = (await savedTasks(page)).find((t) => t.name === "Reserve room for general meeting");
    expect(task.assigneeId).toBe(4);
    expect(task.isComplete).toBe(false);
    expect(await hubTaskNames(page)).not.toContain("Reserve room for general meeting");
  });

  test("TK-16 after Viewing as changes to another member in another tab, the old hub cannot complete the first member's task", async ({ page, context }) => {
    await viewAs(page, "Jordan (Member)");
    await switchUserInOtherTab(context, "Sam (Member)");
    await hubTask(page, "Update club bulletin board").locator(".toggle-complete").click();
    await expect(page.locator("#task-message")).toHaveText("You can only mark your own tasks complete.");
    const task = (await savedTasks(page)).find((t) => t.name === "Update club bulletin board");
    expect(task.isComplete).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Story 10 — Edit, Reassign, or Delete Tasks
// ---------------------------------------------------------------------------

test.describe("Story 10 — officers edit, reassign, and delete tasks", () => {
  test("TK-17 editing name, description, and due date shows on both pages and is kept after refresh", async ({ page }) => {
    await openTasksAs(page);
    await taskRow(page, "Draft budget proposal").locator(".edit-task").click();
    await expect(page.locator("#form-heading")).toHaveText("Edit task");
    await fillTask(page, { name: "Draft spring budget", description: "Use the new template.", dueDate: "2027-01-15" });
    await page.click("#save-button");
    await expect(page.locator("#page-message")).toHaveText("Task updated.");
    await page.reload();
    const row = taskRow(page, "Draft spring budget");
    await expect(row.locator(".task-description")).toHaveText("Use the new template.");
    await expect(row.locator(".task-due")).toHaveText("Jan 15, 2027");
    await expect(taskRow(page, "Draft budget proposal")).toHaveCount(0);

    await viewAs(page, "Morgan (Officer)");
    await expect(hubTask(page, "Draft spring budget").locator(".task-due")).toHaveText("Due Jan 15, 2027");
    await expect(hubTask(page, "Draft spring budget").locator(".task-description")).toHaveText("Use the new template.");
  });

  test("TK-18 a reassigned task appears for the new assignee and not the previous one, also after refresh", async ({ page }) => {
    await openTasksAs(page);
    await taskRow(page, "Reserve room for general meeting").locator(".edit-task").click();
    await fillTask(page, { assignee: "Sam (Member)" });
    await page.click("#save-button");
    await page.reload();
    await expect(taskRow(page, "Reserve room for general meeting").locator(".task-assignee")).toHaveText("Sam");

    await viewAs(page, "Sam (Member)");
    expect(await hubTaskNames(page)).toEqual(["Reserve room for general meeting"]);
    await page.selectOption("#viewing-as", { label: "Jordan (Member)" });
    expect(await hubTaskNames(page)).not.toContain("Reserve room for general meeting");
    expect((await hubTaskNames(page)).length).toBe(2);
  });

  test("TK-19 a deleted task disappears from the officer page and the member's hub, also after refresh; Cancel keeps it", async ({ page }) => {
    await openTasksAs(page);
    page.once("dialog", (dialog) => dialog.dismiss());
    await taskRow(page, "Send event recap email").locator(".delete-task").click();
    await expect(taskRow(page, "Send event recap email")).toHaveCount(1);

    let dialogText = "";
    page.once("dialog", (dialog) => { dialogText = dialog.message(); dialog.accept(); });
    await taskRow(page, "Send event recap email").locator(".delete-task").click();
    expect(dialogText).toBe('Delete the task "Send event recap email"? This cannot be undone.');
    await expect(page.locator("#page-message")).toHaveText("Task deleted.");
    await page.reload();
    await expect(taskRow(page, "Send event recap email")).toHaveCount(0);
    await viewAs(page, "Jordan (Member)");
    expect(await hubTaskNames(page)).not.toContain("Send event recap email");
  });

  test("TK-20 an edit with the name cleared or the assignee unset is not saved; the task is unchanged after refresh", async ({ page }) => {
    await openTasksAs(page);
    await taskRow(page, "Draft budget proposal").locator(".edit-task").click();
    await fillTask(page, { name: "" });
    await page.click("#save-button");
    await expect(page.locator("#task-name-error")).toHaveText("Task name is required.");
    await fillTask(page, { name: "Renamed", assignee: null });
    await page.click("#save-button");
    await expect(page.locator("#task-assignee-error")).toHaveText("Choose an assignee.");
    await expect(page.locator("#form-heading")).toHaveText("Edit task");
    await page.reload();
    await expect(taskRow(page, "Draft budget proposal").locator(".task-assignee")).toHaveText("Morgan");
    await expect(taskRow(page, "Renamed")).toHaveCount(0);
  });

  test("TK-21 deleting every task: the officer page says 'No tasks yet.' and members see the empty message", async ({ page }) => {
    await openTasksAs(page);
    page.on("dialog", (dialog) => dialog.accept());
    while ((await rowCount(page)) > 0) {
      await page.locator("#all-tasks tbody tr .delete-task").first().click();
    }
    await expect(page.locator("#all-tasks-empty")).toHaveText("No tasks yet.");
    await viewAs(page, "Jordan (Member)");
    await expect(page.locator("#my-tasks-empty")).toHaveText("You have no assigned tasks.");
    await expect(page.locator("#upcoming-events-section")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Story 10 — non-officers cannot manage tasks
// ---------------------------------------------------------------------------

test.describe("Story 10 — non-officers cannot edit, reassign, or delete tasks", () => {
  for (const who of ["Jordan (Member)", "Sam (Member)", null]) {
    test(`TK-22 ${who || "nobody chosen"}: no officer link; the task page shows Officers only with no controls`, async ({ page }) => {
      if (who) {
        await viewAs(page, who);
        await expect(page.locator("#officer-link")).toBeHidden();
        await expect(page.locator("#my-tasks .edit-task, #my-tasks .delete-task")).toHaveCount(0);
      }
      await page.goto("/officer-tasks.html");
      await expect(page.locator("#officers-only")).toContainText("Officers only");
      await expect(page.locator("#task-form")).toBeHidden();
      await expect(page.locator(".edit-task:visible, .delete-task:visible")).toHaveCount(0);
    });
  }

  test("TK-23 after switching to a Member in another tab, the open officer page cannot CREATE a task", async ({ page, context }) => {
    await openTasksAs(page);
    await fillTask(page, { name: "Sneaky task", assignee: "Jordan (Member)" });
    await switchUserInOtherTab(context, "Jordan (Member)");
    await page.click("#save-button");
    await expect(page.locator("#officers-only")).toBeVisible();
    await expect(page.locator("#task-form")).toBeHidden();
    expect((await savedTasks(page)).some((t) => t.name === "Sneaky task")).toBe(false);
  });

  test("TK-24 after switching to a Member, the open officer page cannot save an EDIT or a REASSIGNMENT", async ({ page, context }) => {
    await openTasksAs(page);
    await taskRow(page, "Reserve room for general meeting").locator(".edit-task").click();
    await fillTask(page, { name: "Edited by a member", assignee: "Sam (Member)" });
    await switchUserInOtherTab(context, "Sam (Member)");
    await page.click("#save-button");
    await expect(page.locator("#officers-only")).toBeVisible();
    const task = (await savedTasks(page)).find((t) => t.id === 1);
    expect(task.name).toBe("Reserve room for general meeting");
    expect(task.assigneeId).toBe(3);
  });

  test("TK-25 after switching to a Member, the open officer page cannot start editing or DELETE a task", async ({ page, context }) => {
    await openTasksAs(page);
    await switchUserInOtherTab(context, "Jordan (Member)");
    let dialogShown = false;
    page.on("dialog", (dialog) => { dialogShown = true; dialog.accept(); });
    await taskRow(page, "Send event recap email").locator(".delete-task").click();
    await expect(page.locator("#officers-only")).toBeVisible();
    expect(dialogShown).toBe(false);
    expect((await savedTasks(page)).some((t) => t.name === "Send event recap email")).toBe(true);
  });

  test("TK-26 an officer whose ROLE is changed to Member (on the roster page) can no longer delete from an open task page", async ({ page, context }) => {
    await openTasksAs(page); // Avery
    const rosterTab = await context.newPage();
    await rosterTab.goto("/officer-roster.html");
    await rosterTab.locator("#roster tbody tr", { hasText: "Avery" }).locator(".edit-member").click();
    await rosterTab.selectOption("#member-role", "member");
    await rosterTab.click("#save-button");
    await rosterTab.close();

    page.on("dialog", (dialog) => dialog.accept());
    await taskRow(page, "Draft budget proposal").locator(".delete-task").click();
    await expect(page.locator("#officers-only")).toBeVisible();
    expect((await savedTasks(page)).some((t) => t.name === "Draft budget proposal")).toBe(true);
  });
});
