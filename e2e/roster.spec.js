// Browser tests for Story 12 — Manage Club Roster, including PRD §13 Roster
// break tests and the task page's assignee options.
// Source: docs/02-prd.md §7 Story 12, §13 Roster.
const { test, expect, viewAs, hubTaskNames } = require("./helpers");

async function openRosterAs(page, label) {
  await viewAs(page, label || "Avery (Officer)");
  await page.click("#officer-roster-link");
  await expect(page.locator("#officer-area")).toBeVisible();
}

const rosterRow = (page, name) =>
  page.locator("#roster tbody tr").filter({ has: page.locator(".member-name", { hasText: new RegExp("^" + name + "( \\(you\\))?$") }) });
const rosterNames = (page) => page.locator("#roster .member-name").allTextContents();

async function addMember(page, name, role) {
  await page.fill("#member-name", name);
  await page.selectOption("#member-role", role || "member");
  await page.click("#save-button");
}

const pickerOptions = (page) => page.locator("#viewing-as option").allTextContents();
async function assigneeOptions(page) {
  await page.goto("/officer-tasks.html");
  return page.locator("#task-assignee option").allTextContents();
}

test.describe("Story 12 — add members", () => {
  test("RO-1 officer adds a Member; kept after refresh; appears in Viewing as and as a task assignee; their task shows on their hub", async ({ page }) => {
    await openRosterAs(page);
    await addMember(page, "Riley", "member");
    await expect(page.locator("#page-message")).toHaveText("Riley was added to the roster.");
    await page.reload();
    await expect(rosterRow(page, "Riley").locator(".member-role")).toHaveText("Member");
    await expect(rosterRow(page, "Riley").locator(".member-task-count")).toHaveText("0");

    expect(await assigneeOptions(page)).toContain("Riley (Member)");
    await page.fill("#task-name", "Welcome packet");
    await page.selectOption("#task-assignee", { label: "Riley (Member)" });
    await page.click("#save-button");
    await expect(page.locator("#page-message")).toHaveText("Task created.");

    await page.goto("/");
    expect(await pickerOptions(page)).toContain("Riley (Member)");
    await page.selectOption("#viewing-as", { label: "Riley (Member)" });
    expect(await hubTaskNames(page)).toEqual(["Welcome packet"]);
  });

  test("RO-2 officer adds an Officer, who then has officer access", async ({ page }) => {
    await openRosterAs(page);
    await addMember(page, "Casey", "officer");
    await viewAs(page, "Casey (Officer)");
    await expect(page.locator("#officer-roster-link")).toBeVisible();
    await page.click("#officer-roster-link");
    await expect(page.locator("#officer-area")).toBeVisible();
  });

  test("RO-3 a blank name is refused with a field message; a duplicate name is refused", async ({ page }) => {
    await openRosterAs(page);
    await addMember(page, "   ");
    await expect(page.locator("#member-name-error")).toHaveText("Member name is required.");
    await expect(page.locator("#member-name")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#page-message")).toHaveText("The member was not saved. Fix the marked fields.");
    await addMember(page, "jordan");
    await expect(page.locator("#member-name-error")).toHaveText("A member named jordan is already on the roster.");
    expect(await rosterNames(page)).toEqual(["Avery (you)", "Morgan", "Jordan", "Sam"]);
  });
});

test.describe("Story 12 — edit names and roles", () => {
  test("RO-4 renaming a member updates every page and keeps their task assignments", async ({ page }) => {
    await openRosterAs(page);
    await rosterRow(page, "Jordan").locator(".edit-member").click();
    await expect(page.locator("#form-heading")).toHaveText("Edit member");
    await page.fill("#member-name", "Jordan Lee");
    await page.click("#save-button");
    await expect(page.locator("#page-message")).toHaveText("Changes to Jordan Lee were saved.");
    await page.reload();
    await expect(rosterRow(page, "Jordan Lee").locator(".member-task-count")).toHaveText("3");

    const options = await assigneeOptions(page);
    expect(options).toContain("Jordan Lee (Member)");
    expect(options).not.toContain("Jordan (Member)");
    await expect(page.locator("#all-tasks .task-assignee", { hasText: "Jordan Lee" })).toHaveCount(3);

    await viewAs(page, "Jordan Lee (Member)");
    expect((await hubTaskNames(page)).length).toBe(3);
  });

  test("RO-5 changing roles changes access: Member to Officer and Officer to Member", async ({ page }) => {
    await openRosterAs(page);
    await rosterRow(page, "Sam").locator(".edit-member").click();
    await page.selectOption("#member-role", "officer");
    await page.click("#save-button");
    await rosterRow(page, "Morgan").locator(".edit-member").click();
    await page.selectOption("#member-role", "member");
    await page.click("#save-button");
    await page.reload();
    await expect(rosterRow(page, "Sam").locator(".member-role")).toHaveText("Officer");
    await expect(rosterRow(page, "Morgan").locator(".member-role")).toHaveText("Member");

    await viewAs(page, "Sam (Officer)");
    await expect(page.locator("#officer-roster-link")).toBeVisible();
    await viewAs(page, "Morgan (Member)");
    await expect(page.locator("#officer-roster-link")).toBeHidden();
    await page.goto("/officer-roster.html");
    await expect(page.locator("#officers-only")).toBeVisible();
  });

  test("RO-6 the only officer cannot be changed to Member or removed, with a clear explanation", async ({ page }) => {
    await openRosterAs(page);
    // Make Morgan a member so Avery is the only officer.
    await rosterRow(page, "Morgan").locator(".edit-member").click();
    await page.selectOption("#member-role", "member");
    await page.click("#save-button");

    await rosterRow(page, "Avery").locator(".edit-member").click();
    await page.selectOption("#member-role", "member");
    await page.click("#save-button");
    await expect(page.locator("#member-role-error")).toHaveText(
      "Avery is the only officer, so their role can't be changed to Member. Make another member an officer first."
    );
    await page.click("#cancel-button");
    await page.reload();
    await expect(rosterRow(page, "Avery").locator(".member-role")).toHaveText("Officer");

    // Avery's only task is deleted so only the officer rule applies.
    await page.goto("/officer-tasks.html");
    page.on("dialog", (dialog) => dialog.accept());
    await page.locator("#all-tasks tbody tr", { hasText: "Order snacks for social" }).locator(".delete-task").click();
    await page.goto("/officer-roster.html");
    await rosterRow(page, "Avery").locator(".remove-member").click();
    await expect(page.locator("#page-message")).toHaveText(
      "Avery is the only officer, so they can't be removed. Make another member an officer first."
    );
    await expect(rosterRow(page, "Avery")).toHaveCount(1);
  });
});

test.describe("Story 12 / §13 — remove members", () => {
  test("RO-7 a member with no tasks is removed after confirming; gone after refresh, from Viewing as, and from assignee options", async ({ page }) => {
    await openRosterAs(page);
    let dialogText = "";
    page.once("dialog", (dialog) => { dialogText = dialog.message(); dialog.accept(); });
    await rosterRow(page, "Sam").locator(".remove-member").click();
    expect(dialogText).toBe('Remove "Sam" from the roster? This cannot be undone.');
    await expect(page.locator("#page-message")).toHaveText("Sam was removed from the roster.");
    await page.reload();
    expect(await rosterNames(page)).toEqual(["Avery (you)", "Morgan", "Jordan"]);

    expect(await assigneeOptions(page)).not.toContain("Sam (Member)");
    await page.goto("/");
    expect(await pickerOptions(page)).not.toContain("Sam (Member)");
  });

  test("RO-8 cancelling the confirmation keeps the member", async ({ page }) => {
    await openRosterAs(page);
    page.once("dialog", (dialog) => dialog.dismiss());
    await rosterRow(page, "Sam").locator(".remove-member").click();
    await page.reload();
    await expect(rosterRow(page, "Sam")).toHaveCount(1);
  });

  test("RO-9 a member with assigned tasks cannot be removed; the reason is explained; tasks are unchanged", async ({ page }) => {
    await openRosterAs(page);
    const tasksBefore = await page.evaluate(() => localStorage.getItem("clubHub.tasks"));
    let dialogShown = false;
    page.on("dialog", (dialog) => { dialogShown = true; dialog.dismiss(); });
    await rosterRow(page, "Jordan").locator(".remove-member").click();
    await expect(page.locator("#page-message")).toHaveText(
      "Jordan can't be removed because they still have 3 assigned tasks. Reassign or delete those tasks on the Manage tasks page first."
    );
    expect(dialogShown).toBe(false);
    await page.reload();
    await expect(rosterRow(page, "Jordan")).toHaveCount(1);
    expect(await page.evaluate(() => localStorage.getItem("clubHub.tasks"))).toBe(tasksBefore);
    expect(await assigneeOptions(page)).toContain("Jordan (Member)");
  });

  test("RO-10 a completed task also blocks removal", async ({ page }) => {
    await openRosterAs(page);
    // Avery's only seed task, "Order snacks for social", is complete.
    await rosterRow(page, "Avery").locator(".remove-member").click();
    await expect(page.locator("#page-message")).toHaveText(
      "Avery can't be removed because they still have 1 assigned task. Reassign or delete those tasks on the Manage tasks page first."
    );
  });

  test("RO-11 after the member's tasks are reassigned and deleted, they can be removed", async ({ page }) => {
    await openRosterAs(page);
    await page.goto("/officer-tasks.html");
    page.on("dialog", (dialog) => dialog.accept());
    // Reassign one of Jordan's tasks to Sam, delete the other two.
    await page.locator("#all-tasks tbody tr", { hasText: "Reserve room for general meeting" }).locator(".edit-task").click();
    await page.selectOption("#task-assignee", { label: "Sam (Member)" });
    await page.click("#save-button");
    for (const name of ["Send event recap email", "Update club bulletin board"]) {
      await page.locator("#all-tasks tbody tr", { hasText: name }).locator(".delete-task").click();
    }

    await page.goto("/officer-roster.html");
    await expect(rosterRow(page, "Jordan").locator(".member-task-count")).toHaveText("0");
    await rosterRow(page, "Jordan").locator(".remove-member").click();
    await expect(page.locator("#page-message")).toHaveText("Jordan was removed from the roster.");

    await viewAs(page, "Sam (Member)");
    expect(await hubTaskNames(page)).toEqual(["Reserve room for general meeting"]);
  });

  test("RO-12 removing a member and then adding a new one never gives the new member old tasks or the old member's place", async ({ page }) => {
    // Sam is being "viewed as" in the browser when Sam is removed.
    await viewAs(page, "Sam (Member)");
    await openRosterAs(page);
    page.on("dialog", (dialog) => dialog.accept());
    await rosterRow(page, "Sam").locator(".remove-member").click();
    await addMember(page, "Riley", "member");
    const tasksAfter = await page.evaluate(() => JSON.parse(localStorage.getItem("clubHub.tasks")));
    const members = await page.evaluate(() => JSON.parse(localStorage.getItem("clubHub.members")));
    const riley = members.find((m) => m.name === "Riley");
    expect(riley.id).toBeGreaterThan(4);
    expect(tasksAfter.filter((t) => t.assigneeId === riley.id)).toEqual([]);

    await viewAs(page, "Riley (Member)");
    await expect(page.locator("#my-tasks-empty")).toHaveText("You have no assigned tasks.");
  });

  test("RO-13 a removed member left open in another tab's task form cannot be saved as the assignee", async ({ page, context }) => {
    await viewAs(page, "Avery (Officer)");
    await page.goto("/officer-tasks.html");
    await page.fill("#task-name", "Stale assignee");
    await page.selectOption("#task-assignee", { label: "Sam (Member)" });

    const rosterTab = await context.newPage();
    await rosterTab.goto("/officer-roster.html");
    rosterTab.on("dialog", (dialog) => dialog.accept());
    await rosterTab.locator("#roster tbody tr", { hasText: "Sam" }).locator(".remove-member").click();
    await expect(rosterTab.locator("#page-message")).toHaveText("Sam was removed from the roster.");

    await page.click("#save-button");
    await expect(page.locator("#task-assignee-error")).toHaveText("Choose an assignee.");
    const saved = await page.evaluate(() => localStorage.getItem("clubHub.tasks"));
    expect(saved).not.toContain("Stale assignee");
  });

  test("RO-14 roster changes do not change tasks or events", async ({ page }) => {
    await openRosterAs(page);
    await page.goto("/officer-events.html"); // make sure events are saved
    await page.goto("/officer-roster.html");
    const before = await page.evaluate(() => [localStorage.getItem("clubHub.tasks"), localStorage.getItem("clubHub.events")]);
    page.on("dialog", (dialog) => dialog.accept());
    await addMember(page, "Riley", "member");
    await rosterRow(page, "Riley").locator(".edit-member").click();
    await page.fill("#member-name", "Riley B");
    await page.selectOption("#member-role", "officer");
    await page.click("#save-button");
    await rosterRow(page, "Sam").locator(".remove-member").click();
    await rosterRow(page, "Jordan").locator(".remove-member").click(); // refused
    const after = await page.evaluate(() => [localStorage.getItem("clubHub.tasks"), localStorage.getItem("clubHub.events")]);
    expect(after).toEqual(before);
  });
});

test.describe("Story 12 — non-officers cannot change the roster", () => {
  for (const who of ["Jordan (Member)", "Sam (Member)", null]) {
    test(`RO-15 ${who || "nobody chosen"}: Officers only message; no form, Edit, or Remove`, async ({ page }) => {
      if (who) {
        await viewAs(page, who);
        await expect(page.locator("#officer-roster-link")).toBeHidden();
      }
      await page.goto("/officer-roster.html");
      await expect(page.locator("#officers-only")).toContainText("Officers only");
      await expect(page.locator("#member-form")).toBeHidden();
      await expect(page.locator(".edit-member:visible, .remove-member:visible")).toHaveCount(0);
    });
  }

  test("RO-16 if Viewing as changes to a member in another tab, roster changes on the open page are blocked", async ({ page, context }) => {
    await openRosterAs(page);
    const otherTab = await context.newPage();
    await otherTab.goto("/");
    await otherTab.selectOption("#viewing-as", { label: "Jordan (Member)" });

    await addMember(page, "Sneaky", "officer");
    await expect(page.locator("#officers-only")).toBeVisible();
    const saved = await page.evaluate(() => localStorage.getItem("clubHub.members"));
    expect(saved).not.toContain("Sneaky");
  });

  test("RO-17 an officer who changes their own role to Member loses officer access", async ({ page }) => {
    await openRosterAs(page);
    await rosterRow(page, "Avery").locator(".edit-member").click();
    await page.selectOption("#member-role", "member");
    await page.click("#save-button"); // allowed: Morgan is still an officer
    await expect(page.locator("#officers-only")).toBeVisible();
    await page.goto("/");
    await expect(page.locator("#officer-roster-link")).toBeHidden();
  });
});
