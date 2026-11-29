// Shared helpers for the browser tests. Every test gets a fresh browser
// context, so localStorage starts empty and the app seeds its demo data.
const base = require("@playwright/test");

// Same as Playwright's `test`, but each test also fails if the page threw an
// uncaught JavaScript error.
const test = base.test.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    await use(page);
    base.expect(errors, "no uncaught JavaScript errors").toEqual([]);
  },
});
const expect = base.expect;

// Opens the main hub and chooses a member in "Viewing as".
async function viewAs(page, label) {
  await page.goto("/");
  await page.selectOption("#viewing-as", { label: label });
}

// Replaces localStorage with the given keys, then reloads the hub.
async function setStorage(page, items) {
  await page.goto("/");
  await page.evaluate((entries) => {
    localStorage.clear();
    for (const [key, value] of Object.entries(entries)) {
      localStorage.setItem(key, value);
    }
  }, items);
  await page.reload();
}

// The browser's local date `offset` days from today, as "YYYY-MM-DD",
// computed by the app's own dates.js (so it matches what the app uses).
function localDate(page, offset) {
  return page.evaluate((days) => localDateFromToday(days), offset);
}

function hubEventTitles(page) {
  return page.locator("#upcoming-events .event-title").allTextContents();
}

function hubTaskNames(page) {
  return page.locator("#my-tasks .task-name").allTextContents();
}

module.exports = { test, expect, viewAs, setStorage, localDate, hubEventTitles, hubTaskNames };
