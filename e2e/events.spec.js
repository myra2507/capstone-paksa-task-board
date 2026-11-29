// Browser tests for Story 11 — Manage Club Events (officer workflow),
// plus the hub's Upcoming Events updating after event changes.
// Source: docs/02-prd.md §7 Story 11 (and Story 3 for what the hub shows).
const { test, expect, viewAs, localDate, hubEventTitles } = require("./helpers");

// Opens the officer events page as Avery (Officer).
async function openAsOfficer(page) {
  await viewAs(page, "Avery (Officer)");
  await page.click("#officer-events-link");
  await expect(page.locator("#officer-area")).toBeVisible();
}

const row = (page, title) => page.locator("#all-events tbody tr", { hasText: title });
const rowCount = (page) => page.locator("#all-events tbody tr").count();

async function fillEvent(page, values) {
  if ("title" in values) await page.fill("#event-title", values.title);
  if ("date" in values) await page.fill("#event-date", values.date);
  if ("startTime" in values) await page.fill("#event-start-time", values.startTime);
  if ("endTime" in values) await page.fill("#event-end-time", values.endTime);
  if ("location" in values) await page.fill("#event-location", values.location);
  if ("description" in values) await page.fill("#event-description", values.description);
}

test.describe("Story 11 — officer creates events", () => {
  test("EE-1 officer creates an event with every field; it is listed, kept after refresh, and shown on the hub", async ({ page }) => {
    await openAsOfficer(page);
    const date = await localDate(page, 6);
    await fillEvent(page, {
      title: "Movie night",
      date: date,
      startTime: "19:00",
      endTime: "21:30",
      location: "Room 101",
      description: "Popcorn provided.",
    });
    await page.click("#save-button");

    await expect(page.locator("#page-message")).toHaveText("Event created.");
    await expect(page.locator("#form-heading")).toHaveText("Create event");
    await expect(page.locator("#event-title")).toHaveValue("");
    const created = row(page, "Movie night");
    await expect(created.locator(".event-time")).toHaveText("7:00 PM – 9:30 PM");
    await expect(created.locator(".event-location")).toHaveText("Room 101");
    await expect(created.locator(".event-description")).toHaveText("Popcorn provided.");

    await page.reload();
    await expect(row(page, "Movie night")).toHaveCount(1);

    await page.goto("/");
    const item = page.locator("#upcoming-events .event", { hasText: "Movie night" });
    await expect(item.locator(".event-time")).toHaveText("7:00 PM – 9:30 PM");
    await expect(item.locator(".event-location")).toHaveText("Room 101");
    await expect(item.locator(".event-description")).toHaveText("Popcorn provided.");
  });

  test("EE-2 an event with only a title and date is saved; no time, location, or description is shown", async ({ page }) => {
    await openAsOfficer(page);
    await fillEvent(page, { title: "Quick huddle", date: await localDate(page, 1) });
    await page.click("#save-button");
    await expect(page.locator("#page-message")).toHaveText("Event created.");

    await page.goto("/");
    const item = page.locator("#upcoming-events .event", { hasText: "Quick huddle" });
    await expect(item.locator(".event-date")).toBeVisible();
    await expect(item.locator(".event-time")).toHaveCount(0);
    await expect(item.locator(".event-location")).toHaveCount(0);
    await expect(item.locator(".event-description")).toHaveCount(0);
  });

  test("EE-3 a new event dated before today is saved but not shown in Upcoming Events", async ({ page }) => {
    await openAsOfficer(page);
    await fillEvent(page, { title: "Already happened", date: await localDate(page, -2) });
    await page.click("#save-button");
    await expect(page.locator("#page-message")).toHaveText(
      "Event created. Its date is before today, so it won't appear in Upcoming Events."
    );
    await expect(row(page, "Already happened").locator(".past-label")).toHaveText("Past");
    await page.goto("/");
    expect(await hubEventTitles(page)).not.toContain("Already happened");
  });

  test("EE-4 HTML typed into a title is shown as plain text", async ({ page }) => {
    await openAsOfficer(page);
    await fillEvent(page, { title: "<b>Bold?</b>", date: await localDate(page, 3) });
    await page.click("#save-button");
    await expect(row(page, "<b>Bold?</b>")).toHaveCount(1);
    await page.goto("/");
    expect(await hubEventTitles(page)).toContain("<b>Bold?</b>");
  });
});

test.describe("Story 11 — required fields and invalid input", () => {
  test("EE-5 empty form: title AND date are each identified, nothing is saved", async ({ page }) => {
    await openAsOfficer(page);
    const before = await rowCount(page);
    await page.click("#save-button");
    await expect(page.locator("#event-title-error")).toHaveText("Event title is required.");
    await expect(page.locator("#event-date-error")).toHaveText("Event date is required.");
    await expect(page.locator("#event-title")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#event-date")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#page-message")).toHaveText("The event was not saved. Fix the marked fields.");
    expect(await rowCount(page)).toBe(before);
  });

  test("EE-6 title but no date: only the date is identified, the title is kept", async ({ page }) => {
    await openAsOfficer(page);
    const before = await rowCount(page);
    await fillEvent(page, { title: "Needs a date" });
    await page.click("#save-button");
    await expect(page.locator("#event-date-error")).toHaveText("Event date is required.");
    await expect(page.locator("#event-title-error")).toBeHidden();
    await expect(page.locator("#event-title")).toHaveValue("Needs a date");
    expect(await rowCount(page)).toBe(before);
  });

  test("EE-7 date but no title (or only spaces): only the title is identified", async ({ page }) => {
    await openAsOfficer(page);
    const before = await rowCount(page);
    await fillEvent(page, { title: "   ", date: await localDate(page, 2) });
    await page.click("#save-button");
    await expect(page.locator("#event-title-error")).toHaveText("Event title is required.");
    await expect(page.locator("#event-date-error")).toBeHidden();
    expect(await rowCount(page)).toBe(before);
  });

  test("EE-8 an impossible date (Feb 30) cannot be saved and the date field is identified", async ({ page }) => {
    await openAsOfficer(page);
    const before = await rowCount(page);
    await fillEvent(page, { title: "Bad date" });
    // A date input rejects impossible dates and reports an empty value.
    await page.locator("#event-date").evaluate((input) => { input.value = "2027-02-30"; });
    await page.click("#save-button");
    await expect(page.locator("#event-date-error")).toHaveText("Event date is required.");
    expect(await rowCount(page)).toBe(before);
  });

  test("EE-9 an end time before the start time is refused (assumption; PRD does not state it)", async ({ page }) => {
    await openAsOfficer(page);
    const before = await rowCount(page);
    await fillEvent(page, { title: "Backwards", date: await localDate(page, 2), startTime: "20:00", endTime: "18:00" });
    await page.click("#save-button");
    await expect(page.locator("#event-end-time-error")).toHaveText("End time must be after the start time.");
    expect(await rowCount(page)).toBe(before);
  });
});

test.describe("Story 11 — officer edits events", () => {
  test("EE-10 editing changes the title and time and clears optional fields; the hub and a refresh show the change", async ({ page }) => {
    await openAsOfficer(page);
    await row(page, "General meeting").locator(".edit-event").click();
    await expect(page.locator("#form-heading")).toHaveText("Edit event");
    await expect(page.locator("#event-location")).toHaveValue("Hall of Languages 107");

    await fillEvent(page, { title: "General meeting (new room)", startTime: "17:00", endTime: "", location: "", description: "" });
    await page.click("#save-button");
    await expect(page.locator("#page-message")).toHaveText("Event updated.");

    await page.reload();
    const edited = row(page, "General meeting (new room)");
    await expect(edited.locator(".event-time")).toHaveText("5:00 PM");
    await expect(edited.locator(".event-location")).toHaveText("");
    await expect(edited.locator(".event-description")).toHaveText("");

    await page.goto("/");
    const titles = await hubEventTitles(page);
    expect(titles).toContain("General meeting (new room)");
    expect(titles).not.toContain("General meeting");
    const item = page.locator("#upcoming-events .event", { hasText: "General meeting (new room)" });
    await expect(item.locator(".event-time")).toHaveText("5:00 PM");
    await expect(item.locator(".event-location")).toHaveCount(0);
    await expect(item.locator(".event-description")).toHaveCount(0);
  });

  test("EE-11 editing adds optional details to an event that had none", async ({ page }) => {
    await openAsOfficer(page);
    await row(page, "Spring planning retreat").locator(".edit-event").click();
    await fillEvent(page, { startTime: "09:00", location: "Lodge", description: "Overnight trip." });
    await page.click("#save-button");
    await page.goto("/");
    const item = page.locator("#upcoming-events .event", { hasText: "Spring planning retreat" });
    await expect(item.locator(".event-time")).toHaveText("9:00 AM");
    await expect(item.locator(".event-location")).toHaveText("Lodge");
    await expect(item.locator(".event-description")).toHaveText("Overnight trip.");
  });

  test("EE-12 moving an event to yesterday removes it from Upcoming Events but keeps it in All Events", async ({ page }) => {
    await openAsOfficer(page);
    await row(page, "Volunteer day").locator(".edit-event").click();
    await fillEvent(page, { date: await localDate(page, -1) });
    await page.click("#save-button");
    await expect(page.locator("#page-message")).toContainText("won't appear in Upcoming Events");
    await expect(row(page, "Volunteer day").locator(".past-label")).toHaveText("Past");
    await page.goto("/");
    expect(await hubEventTitles(page)).not.toContain("Volunteer day");
  });

  test("EE-13 an edit with the title cleared is not saved and the original stays", async ({ page }) => {
    await openAsOfficer(page);
    await row(page, "Officer check-in").locator(".edit-event").click();
    await fillEvent(page, { title: "" });
    await page.click("#save-button");
    await expect(page.locator("#event-title-error")).toHaveText("Event title is required.");
    await expect(page.locator("#form-heading")).toHaveText("Edit event");
    await page.reload();
    await expect(row(page, "Officer check-in")).toHaveCount(1);
  });

  test("EE-14 Cancel discards edits", async ({ page }) => {
    await openAsOfficer(page);
    await row(page, "Officer check-in").locator(".edit-event").click();
    await fillEvent(page, { title: "Should not save" });
    await page.click("#cancel-button");
    await expect(page.locator("#form-heading")).toHaveText("Create event");
    await expect(page.locator("#cancel-button")).toBeHidden();
    await page.reload();
    await expect(row(page, "Officer check-in")).toHaveCount(1);
    await expect(row(page, "Should not save")).toHaveCount(0);
  });
});

test.describe("Story 11 — officer deletes events", () => {
  test("EE-15 delete after confirming: gone from All Events, the hub, and after refresh; tasks and roster untouched", async ({ page }) => {
    await openAsOfficer(page);
    const tasksBefore = await page.evaluate(() => localStorage.getItem("clubHub.tasks"));
    const membersBefore = await page.evaluate(() => localStorage.getItem("clubHub.members"));

    let dialogText = "";
    page.once("dialog", (dialog) => { dialogText = dialog.message(); dialog.accept(); });
    await row(page, "General meeting").locator(".delete-event").click();
    expect(dialogText).toBe('Delete the event "General meeting"? This cannot be undone.');
    await expect(page.locator("#page-message")).toHaveText("Event deleted.");
    await expect(row(page, "General meeting")).toHaveCount(0);

    await page.reload();
    await expect(row(page, "General meeting")).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("clubHub.tasks"))).toBe(tasksBefore);
    expect(await page.evaluate(() => localStorage.getItem("clubHub.members"))).toBe(membersBefore);

    await page.goto("/");
    expect(await hubEventTitles(page)).not.toContain("General meeting");
    await page.goto("/officer-tasks.html");
    await expect(page.locator("#all-tasks tbody tr")).toHaveCount(5);
  });

  test("EE-16 cancelling the confirmation keeps the event", async ({ page }) => {
    await openAsOfficer(page);
    const before = await rowCount(page);
    page.once("dialog", (dialog) => dialog.dismiss());
    await row(page, "Volunteer day").locator(".delete-event").click();
    await expect(page.locator("#page-message")).not.toHaveText("Event deleted.");
    await page.reload();
    expect(await rowCount(page)).toBe(before);
  });

  test("EE-17 deleting every event: officer page says 'No events yet.' and the hub shows the empty message", async ({ page }) => {
    await openAsOfficer(page);
    page.on("dialog", (dialog) => dialog.accept());
    while ((await rowCount(page)) > 0) {
      await page.locator("#all-events tbody tr .delete-event").first().click();
    }
    await expect(page.locator("#all-events-empty")).toHaveText("No events yet.");
    await expect(page.locator("#all-events")).toBeHidden();
    await page.goto("/");
    await expect(page.locator("#events-empty")).toHaveText("There are no upcoming events.");
  });
});

test.describe("Story 11 — non-officers cannot manage events", () => {
  for (const who of ["Jordan (Member)", "Sam (Member)", null]) {
    test(`EE-18 ${who || "nobody chosen"}: Officers only message, no form, no Edit or Delete`, async ({ page }) => {
      if (who) {
        await viewAs(page, who);
        await expect(page.locator("#officer-events-link")).toBeHidden();
      }
      await page.goto("/officer-events.html");
      await expect(page.locator("#officers-only")).toBeVisible();
      await expect(page.locator("#officers-only")).toContainText("Officers only");
      await expect(page.locator("#event-form")).toBeHidden();
      await expect(page.locator(".edit-event:visible, .delete-event:visible")).toHaveCount(0);
    });
  }

  test("EE-19 officers see the Manage events link on the hub", async ({ page }) => {
    await viewAs(page, "Morgan (Officer)");
    await expect(page.locator("#officer-events-link")).toBeVisible();
    await page.click("#officer-events-link");
    await expect(page).toHaveURL(/officer-events\.html$/);
    await expect(page.locator("#officer-area")).toBeVisible();
  });

  test("EE-20 if Viewing as changes to a member in another tab, a save on the open officer page is blocked", async ({ page, context }) => {
    await openAsOfficer(page);
    await fillEvent(page, { title: "Sneaky event", date: await localDate(page, 3) });

    const otherTab = await context.newPage();
    await otherTab.goto("/");
    await otherTab.selectOption("#viewing-as", { label: "Jordan (Member)" });

    await page.click("#save-button");
    await expect(page.locator("#officers-only")).toBeVisible();
    const saved = await page.evaluate(() => localStorage.getItem("clubHub.events"));
    expect(saved).not.toContain("Sneaky event");
  });
});
