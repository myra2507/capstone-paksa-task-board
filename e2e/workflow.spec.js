// The complete MVP flow from PRD §6:
//   "Officer assigns task → task appears in assigned member's hub → member
//    sees task and due date → member sees upcoming events in the same hub →
//    member marks task complete."
// plus the PRD §9 conditions it touches. Everything is done through the
// pages, as a person would; storage is only read to confirm results.
const { test, expect, viewAs, localDate, hubTaskNames, hubEventTitles } = require("./helpers");

test("WF-1 PRD §6 end-to-end: officer assigns → member sees task and due date with upcoming events on the same hub → member completes it", async ({ page }) => {
  // 1. Officer assigns a task to Sam (who has no tasks yet), with a due date.
  await viewAs(page, "Avery (Officer)");
  await page.click("#officer-link");
  // Wait for the officer page to finish loading before using its scripts.
  await expect(page.locator("#officer-area")).toBeVisible();
  const dueDate = await localDate(page, 3);
  const dueText = "Due " + (await page.evaluate((d) => formatDueDate(d), dueDate));
  await page.fill("#task-name", "Print event flyers");
  await page.selectOption("#task-assignee", { label: "Sam (Member)" });
  await page.fill("#task-description", "50 copies.");
  await page.fill("#task-due-date", dueDate);
  await page.click("#save-button");
  await expect(page.locator("#page-message")).toHaveText("Task created.");

  // An officer also adds an event happening today.
  await page.goto("/officer-events.html");
  await page.fill("#event-title", "Flyer handout");
  await page.fill("#event-date", await localDate(page, 0));
  await page.fill("#event-start-time", "12:00");
  await page.click("#save-button");
  await expect(page.locator("#page-message")).toHaveText("Event created.");

  // 2–3. Sam opens the app: the hub is the first page; the task is in My Tasks with its due date.
  await page.goto("/");
  await page.selectOption("#viewing-as", { label: "Sam (Member)" });
  expect(await hubTaskNames(page)).toEqual(["Print event flyers"]);
  const task = page.locator("#my-tasks .task", { hasText: "Print event flyers" });
  await expect(task.locator(".task-due")).toHaveText(dueText);
  await expect(task.locator(".task-status")).toHaveText("Not complete");
  await expect(task.locator(".task-description")).toHaveText("50 copies.");

  // 4. On the SAME page, Upcoming Events shows today's events (including the new one) first.
  await expect(page.locator("#upcoming-events-section")).toBeVisible();
  const events = await hubEventTitles(page);
  expect(events).toContain("Flyer handout");
  expect(events.indexOf("Flyer handout")).toBeLessThan(events.indexOf("Volunteer day")); // today before +4 days
  expect(events).not.toContain("Welcome mixer (past)");

  // Another member does not see Sam's task (PRD §9 condition 5).
  await page.selectOption("#viewing-as", { label: "Jordan (Member)" });
  expect(await hubTaskNames(page)).not.toContain("Print event flyers");

  // 5. Sam marks the task complete; it stays complete after a refresh.
  await page.selectOption("#viewing-as", { label: "Sam (Member)" });
  await task.locator(".toggle-complete").click();
  await expect(task.locator(".task-status")).toHaveText("Complete");
  await page.reload();
  await expect(page.locator("#my-tasks .task", { hasText: "Print event flyers" }).locator(".task-status")).toHaveText("Complete");

  // The officer sees it as complete in the officer task-management area.
  await page.selectOption("#viewing-as", { label: "Avery (Officer)" });
  await page.goto("/officer-tasks.html");
  await expect(page.locator("#all-tasks tbody tr", { hasText: "Print event flyers" }).locator(".task-status")).toHaveText("Complete");
});
