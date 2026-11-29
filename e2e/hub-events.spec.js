// Browser tests for Stories 3 and 4 — Upcoming Events on the main hub, and
// the two hub sections staying independent. Source: docs/02-prd.md §7.
const { test, expect, viewAs, setStorage, localDate, hubEventTitles, hubTaskNames } = require("./helpers");

const event = (id, title, date, startTime) =>
  ({ id, title, date, startTime: startTime || "", endTime: "", location: "", description: "" });

test.describe("Story 3 — Upcoming Events", () => {
  test("HE-1 seed data: today's events shown (timed first), past event hidden, future in date order", async ({ page }) => {
    await page.goto("/");
    expect(await hubEventTitles(page)).toEqual([
      "General meeting", // today 6:30 PM
      "Officer check-in", // today, no time
      "Volunteer day", // +4 days
      "Spring planning retreat", // +10 days
    ]);
    expect(await hubEventTitles(page)).not.toContain("Welcome mixer (past)");
  });

  test("HE-2 events entered out of order are shown earliest first; today shown; past hidden", async ({ page }) => {
    await page.goto("/");
    const d = async (n) => localDate(page, n);
    const events = [
      event(1, "In 20 days", await d(20)),
      event(2, "Yesterday", await d(-1)),
      event(3, "Today", await d(0)),
      event(4, "In 2 days", await d(2)),
      event(5, "Last month", await d(-30)),
    ];
    await setStorage(page, { "clubHub.events": JSON.stringify(events) });
    expect(await hubEventTitles(page)).toEqual(["Today", "In 2 days", "In 20 days"]);
  });

  test("HE-3 each event shows its title and date; optional details only when provided", async ({ page }) => {
    await page.goto("/");
    const items = page.locator("#upcoming-events .event");
    const count = await items.count();
    for (let i = 0; i < count; i++) {
      await expect(items.nth(i).locator(".event-title")).not.toBeEmpty();
      await expect(items.nth(i).locator(".event-date")).toHaveText(/^\w{3}, \w{3} \d{1,2}, \d{4}$/);
    }
    const full = page.locator("#upcoming-events .event", { hasText: "General meeting" });
    await expect(full.locator(".event-time")).toHaveText("6:30 PM – 8:00 PM");
    await expect(full.locator(".event-location")).toHaveText("Hall of Languages 107");
    await expect(full.locator(".event-description")).toHaveText("Monthly meeting for all members.");
    const bare = page.locator("#upcoming-events .event", { hasText: "Spring planning retreat" });
    await expect(bare.locator(".event-time, .event-location, .event-description")).toHaveCount(0);
  });

  test("HE-4 no events at all: the section shows 'There are no upcoming events.'", async ({ page }) => {
    await setStorage(page, { "clubHub.events": "[]" });
    await expect(page.locator("#events-empty")).toHaveText("There are no upcoming events.");
    expect(await hubEventTitles(page)).toEqual([]);
  });

  test("HE-5 only past events: the section shows the empty message", async ({ page }) => {
    await page.goto("/");
    const past = [event(1, "Old", await localDate(page, -5)), event(2, "Older", await localDate(page, -40))];
    await setStorage(page, { "clubHub.events": JSON.stringify(past) });
    await expect(page.locator("#events-empty")).toHaveText("There are no upcoming events.");
    expect(await hubEventTitles(page)).toEqual([]);
  });
});

test.describe("Story 4 — tasks and events together on the hub", () => {
  test("HE-6 the hub is the first page and shows My Tasks and Upcoming Events as separate sections", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("main h2")).toHaveText(["My Tasks", "Upcoming Events"]);
    await expect(page.locator("#my-tasks-section")).toBeVisible();
    await expect(page.locator("#upcoming-events-section")).toBeVisible();
    // Events show even before a member is chosen.
    expect((await hubEventTitles(page)).length).toBe(4);
  });

  test("HE-7 a member with no tasks still sees Upcoming Events", async ({ page }) => {
    await viewAs(page, "Sam (Member)");
    await expect(page.locator("#my-tasks-empty")).toHaveText("You have no assigned tasks.");
    expect(await hubTaskNames(page)).toEqual([]);
    await expect(page.locator("#upcoming-events-section")).toBeVisible();
    expect((await hubEventTitles(page)).length).toBe(4);
  });

  test("HE-8 with no upcoming events, My Tasks still shows the member's tasks", async ({ page }) => {
    await setStorage(page, { "clubHub.events": "[]" });
    await page.selectOption("#viewing-as", { label: "Jordan (Member)" });
    await expect(page.locator("#events-empty")).toHaveText("There are no upcoming events.");
    expect((await hubTaskNames(page)).length).toBe(3);
  });

  test("HE-9 both empty: both sections stay visible, each with its own message", async ({ page }) => {
    await setStorage(page, { "clubHub.events": "[]" });
    await page.selectOption("#viewing-as", { label: "Sam (Member)" });
    await expect(page.locator("#my-tasks-section")).toBeVisible();
    await expect(page.locator("#upcoming-events-section")).toBeVisible();
    await expect(page.locator("#my-tasks-empty")).toHaveText("You have no assigned tasks.");
    await expect(page.locator("#events-empty")).toHaveText("There are no upcoming events.");
  });

  test("HE-10 broken event data shows an events error but tasks still render", async ({ page }) => {
    await setStorage(page, { "clubHub.events": "[null]", "clubHub.currentMemberId": "3" });
    await expect(page.locator("#events-empty")).toHaveText("Upcoming events couldn't be shown. Try refreshing the page.");
    expect((await hubTaskNames(page)).length).toBe(3);
  });

  test("HE-11 a browser with saved tasks but no events keeps its tasks and gets demo events", async ({ page }) => {
    const tasks = JSON.stringify([
      { id: 1, name: "My saved task", description: "", assigneeId: 4, dueDate: "", isComplete: false, createdAt: "2026-10-27T00:00:00.000Z" },
    ]);
    const members = JSON.stringify([
      { id: 1, name: "Avery", role: "officer" }, { id: 2, name: "Morgan", role: "officer" },
      { id: 3, name: "Jordan", role: "member" }, { id: 4, name: "Sam", role: "member" },
    ]);
    await setStorage(page, { "clubHub.members": members, "clubHub.tasks": tasks, "clubHub.currentMemberId": "4" });
    expect(await hubTaskNames(page)).toEqual(["My saved task"]);
    expect((await hubEventTitles(page)).length).toBe(4);
    expect(await page.evaluate(() => localStorage.getItem("clubHub.tasks"))).toBe(tasks);
    await expect(page.locator("#storage-notice")).toBeHidden();
  });
});
