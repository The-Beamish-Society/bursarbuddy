import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const web = process.env.WEB === "1";
const url = web ? "http://127.0.0.1:3000/" : pathToFileURL("build/Apartment-4B.html").href;
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function workspace(t, width = 1280) {
  const page = await browser.newPage({ viewport: { width, height: 910 }, offline: !web });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    if (new URL(request.url()).origin !== new URL(url).origin) errors.push(request.url());
  });
  page.setDefaultTimeout(10000);
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(url, { timeout: 60000 });
  await page.waitForSelector(".workspace:not([inert])");
  return {
    page,
    click: name => page.getByRole("button", { name, exact: true }).click(),
    check: name => page.getByRole("checkbox", { name, exact: true }).check(),
    total: () => page.locator(".total").innerText(),
    fits: async () => assert.equal(await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll("dialog[open]")].every(e => e.scrollWidth <= e.clientWidth)
    ), true, "page and dialogs must fit without horizontal scrolling"),
  };
}

test("both approval rules, reload and a single recording", async t => {
  const { page, click, check, total, fits } = await workspace(t);
  assert.equal(await total(), "$1,503.50");
  await click("Review split");
  await page.getByRole("radio", { name: /both shares/ }).check();
  await click("Prepare split");
  await check("Dana approves their own share");
  await check("Cory approves their own share");
  const record = page.getByRole("button", { name: "Record split" });
  assert.equal(await record.isDisabled(), true);
  await fits();
  await page.reload();
  await click("Continue review");
  await page.getByText(/2 of 4 approvals/).waitFor();
  await click("Cancel draft");
  await click("Review split");
  await click("Prepare split");
  await check("Dana approves their own share");
  await check("Cory approves their own share");
  assert.equal(await total(), "$1,503.50");
  await click("Record split");
  assert.equal(await total(), "$1,587.82");
  await click("View replay");
  await page.locator(".replay-detail").getByText("Split recorded").waitFor();
  await click("Previous");
  assert.match(await page.locator(".replay-detail").innerText(), /Ready for your final confirmation/);
  await click("Overview");
  await page.reload();
  await page.waitForSelector(".workspace:not([inert])");
  assert.equal(await total(), "$1,587.82");
  await click("Reset demo");
  await page.getByRole("dialog").getByRole("button", { name: "Reset demo" }).click();
  assert.equal(await total(), "$1,503.50");
});

test("phone layout, a changed budget and a new bill", async t => {
  const { page, click, fits, total } = await workspace(t, 360);
  await fits();
  await click("Edit");
  await page.getByLabel(/December 2026 limit/).fill("1550.00");
  await click("Save budget");
  await page.getByText("$46.50 left").waitFor();
  await click("Add expense");
  await page.getByLabel("Description").fill("Farmers market");
  await page.getByLabel("Amount ($)").fill("12.71");
  await page.getByLabel("Paid by").selectOption("Cory");
  await fits();
  await page.getByRole("dialog").getByRole("button", { name: "Add expense" }).click();
  assert.equal(await total(), "$1,503.50");
  await click("Expenses");
  await page.getByLabel("Search expenses").fill("farmers");
  await page.locator("button.expense").click();
  await fits();
  const text = await page.getByRole("dialog").innerText();
  assert.match(text, /\$6\.35/);
  assert.match(text, /\$6\.36/);
  await page.keyboard.press("Escape");
  await click("Roommates");
  await fits();
});

test("team projection and the original handoff survive a budget edit", async t => {
  const { page, click, fits } = await workspace(t, 390);
  await click("Review split");
  await click("Team review");
  const dialog = page.getByRole("dialog");
  await dialog.getByText(/Team handoff/).first().click();
  await dialog.getByText("Independent check").waitFor();
  assert.match(await dialog.innerText(), /\$212\.18 left/);
  await fits();
  await click("Prepare split");
  await click("Close");
  await click("Edit");
  await page.getByLabel(/December 2026 limit/).fill("1500");
  await click("Save budget");
  await click("Continue review");
  assert.match(await dialog.innerText(), /\$87\.82 over budget/);
  await click("Close");
  await click("Replay");
  await click("Previous");
  const detail = await page.locator(".replay-detail").innerText();
  assert.match(detail, /Independent check/);
  assert.match(detail, /\$212\.18 left/);
  await fits();
});

test("team reviews keep the same approvals and export one reproducible decision at a time", async t => {
  const { page, click, check, fits, total } = await workspace(t, 360);
  await click("Review split");
  await click("Team review");
  await click("Prepare split");
  await check("Dana approves their own share");
  await check("Cory approves their own share");
  await click("Close");
  await click("Edit");
  await page.getByLabel(/December 2026 limit/).fill("1500");
  await click("Save budget");
  await page.reload();
  await click("Continue review");
  const record = page.getByRole("button", { name: "Record split" });
  assert.equal(await record.isDisabled(), true);
  await page.getByText(/Earlier forecast/).waitFor();
  await fits();
  await click("Review updated budget");
  assert.equal(await page.getByRole("checkbox", { checked: true }).count(), 2);
  assert.equal(await record.isEnabled(), true);
  assert.equal(await total(), "$1,503.50");
  await click("Record split");
  assert.equal(await total(), "$1,587.82");
  await click("View replay");
  const detail = page.locator(".replay-detail");
  await detail.getByText("Compare outcomes").click();
  const selected = detail.locator("td[aria-current]");
  assert.equal(await selected.innerText(), "Ready");
  const download = async () => {
    const pending = page.waitForEvent("download");
    await detail.getByRole("link", { name: "Download decision" }).click();
    const path = await (await pending).path();
    return execFileSync(process.execPath, ["--import", "tsx", "scripts/check-decision.ts", path], { encoding: "utf8" });
  };
  assert.match(await download(), /team review with 2 approvals.*recorded.*\$84\.32/);
  await click("Previous");
  await detail.getByText("Budget reviewed").waitFor();
  assert.match(await detail.innerText(), /\$87\.82 over budget/);
  await click("Previous");
  assert.equal(await selected.innerText(), "Review budget");
  assert.equal(await detail.locator("td").first().innerText(), "Ready");
  assert.match(await download(), /budget-review.*\$0\.00/);
  await fits();
  await click("Previous");
  assert.equal(await selected.innerText(), "Ready");
  assert.doesNotMatch(await detail.innerText(), /\$87\.82 over budget/);
  await click("Overview");
  assert.equal(await total(), "$1,587.82");
});

test("a second browser checks a decision locally without importing it into the apartment", async t => {
  const first = await workspace(t);
  await first.click("Review split");
  await first.click("Team review");
  await first.page.getByRole("radio", { name: /both shares/ }).check();
  await first.click("Prepare split");
  await first.check("Dana approves their own share");
  await first.check("Cory approves their own share");
  await first.click("Close");
  await first.click("Replay");
  const downloaded = first.page.waitForEvent("download");
  await first.page.getByRole("link", { name: "Download decision" }).click();
  const path = await (await downloaded).path();
  const { page, click, fits, total } = await workspace(t, 360);
  await click("Replay");
  const choose = async file => {
    const picker = page.waitForEvent("filechooser");
    await click("Check a decision file");
    await (await picker).setFiles(file);
  };
  await choose(path);
  const dialog = page.getByRole("dialog");
  await dialog.getByText("The file matches the replay.").waitFor();
  assert.match(await dialog.innerText(), /2 of 4 approvals/);
  await dialog.getByText("Compare outcomes").click();
  assert.equal(await dialog.locator("td[aria-current]").innerText(), "2 missing");
  await fits();
  await click("Previous");
  assert.match(await dialog.innerText(), /1 of 4 approvals/);
  await click("Previous");
  await dialog.getByText("Independent check").waitFor();
  await fits();
  await click("Close");
  const { readFile } = await import("node:fs/promises");
  const edited = JSON.parse(await readFile(path, "utf8"));
  edited.sharedChangeCents = 8432;
  await choose({ name: "edited.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(edited)) });
  await dialog.getByRole("alert").waitFor();
  await click("Close");
  await page.getByText("No decisions yet").waitFor();
  await click("Overview");
  assert.equal(await total(), "$1,503.50");
});

test("a follow-up and a clarified bill lead to the requested approval rule", async t => {
  const { page, click, fits } = await workspace(t, 375);
  const ask = async text => {
    await page.getByLabel("Ask Buddy").fill(text);
    await click("Send question");
    return page.locator(".answer").last().innerText();
  };
  assert.match(await ask("What did I spend on groceries last month?"), /\$45\.42/);
  assert.match(await ask("And December?"), /\$28\.25/);
  await click("Add expense");
  await page.getByLabel("Description").fill("Market basket");
  await page.getByLabel("Amount ($)").fill("16.45");
  await page.getByRole("dialog").getByRole("button", { name: "Add expense" }).click();
  await click("Dismiss notification");
  assert.match(await ask("Split the bill under the every share rule"), /Which one/);
  assert.match(await ask("Kroger"), /both shares/);
  await page.locator(".answer").last().getByRole("button", { name: /Kroger/ }).click();
  assert.equal(await page.getByRole("radio", { name: /both shares/ }).isChecked(), true);
  await click("Prepare split");
  await click("Close");
  await fits();
  assert.equal(await page.locator(".conversation .bill-options").count(), 0);
  await click("Clear conversation");
  await click("Continue review");
  assert.equal(await page.getByRole("checkbox").count(), 4);
});

test("practice is isolated, keeps first attempts and exports a reproducible result", async t => {
  const { page, click, total, fits } = await workspace(t, 375);
  await click("Practice");
  const decide = async label => {
    await page.getByRole("radio", { name: label, exact: true }).check();
    await click("Check decision");
    await page.locator(".feedback").waitFor();
    await fits();
  };
  await decide("Send for approval");
  assert.match(await page.locator(".feedback").innerText(), /Look again/);
  await page.locator(".plan-review summary").click();
  assert.match(await page.locator(".plan-details").innerText(), /approval list does not match/);
  await click("Try again");
  await decide("Correct the approval list");
  await click("Next case");
  await decide("Send for approval");
  await page.reload();
  await click("Practice");
  await click("Next case");
  await decide("Correct the shares");
  await click("Next case");
  await decide("Recalculate the budget");
  const downloaded = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download results" }).click();
  const file = await downloaded;
  const { readFile } = await import("node:fs/promises");
  const report = JSON.parse(await readFile(await file.path(), "utf8"));
  assert.equal(report.firstTry, 3);
  assert.equal(report.reviewed, 4);
  assert.equal(report.results.length, 5);
  assert.ok(report.results.every(r => r.sharedChangeCents === 0));
  const output = execFileSync(process.execPath, ["--import", "tsx", "scripts/check-practice.ts", await file.path()], { encoding: "utf8" });
  assert.match(output, /5 decisions across 4 cases. 3 correct/);
  await click("Back to apartment");
  assert.equal(await total(), "$1,503.50");
  await click("Replay");
  await page.getByText("No decisions yet").waitFor();
  await click("Practice");
  await click("Restart practice");
  await page.getByRole("dialog").getByRole("button", { name: "Restart practice" }).click();
  await page.getByText("0 of 4").waitFor();
});

test("recurring expenses preview the dates and support per-month review", async t => {
  const { page, click, fits } = await workspace(t, 390);
  await click("Add expense");
  await page.getByLabel("Description").fill("Water");
  await page.getByLabel("Amount ($)").fill("10.35");
  await page.getByLabel("Date", { exact: true }).fill("2026-09-11");
  await page.getByLabel("Category").selectOption("Utilities");
  await page.getByLabel("Repeat").selectOption("2026-12");
  await page.getByText("4 entries · Sep 11, Oct 11, Nov 11, Dec 11").waitFor();
  await fits();
  await page.getByRole("dialog").getByRole("button", { name: "Add expense" }).click();
  await click("View replay");
  assert.match(await page.locator(".replay-detail").innerText(), /Water.*Monthly series/);
  await click("Expenses");
  await page.getByLabel("Spending period").selectOption("2026");
  await page.getByLabel("Expense type").selectOption("recurring");
  await page.getByLabel("Search expenses").fill("water");
  assert.equal(await page.locator("button.expense").count(), 4);
  await page.locator("button.expense").first().click();
  assert.match(await page.getByRole("dialog").innerText(), /Monthly series.*Sep 11.*Dec 11/);
  await click("Close");
  await page.getByLabel("Ask Buddy").fill("Recurring expenses");
  await click("Send question");
  assert.match(await page.locator(".answer").innerText(), /16 recurring entries.*\$41\.40 waiting/);
  await fits();
});

test("calculation details and month comparisons work with the built-in assistant", async t => {
  const { page, click, fits } = await workspace(t, 375);
  const sent = [];
  page.on("request", req => { if (req.url().endsWith("/api/buddy")) sent.push(req.url()); });
  if (!web) assert.equal(await page.getByLabel("Choose Buddy mode").count(), 0);
  await click("Budget");
  await page.getByText("Show calculation").click();
  const figures = page.locator(".report dl");
  assert.match(await figures.innerText(), /\$1,503\.50/);
  assert.match(await figures.innerText(), /\$212\.18/);
  await page.getByLabel("Ask Buddy").fill("Compare months");
  await click("Send question");
  assert.match(await page.locator(".answer").last().innerText(), /\$42\.14 lower than November.*18th/);
  await page.getByLabel("Ask Buddy").fill("And November?");
  await click("Send question");
  assert.match(await page.locator(".answer").last().innerText(), /November 2026.*October/);
  await fits();
  assert.deepEqual(sent, []);
});

if (web && process.env.TEST_BUDDY === "1") {
  async function enableModel({ page, click }) {
    await click("Choose Buddy mode");
    await page.getByRole("dialog").getByRole("button", { name: /^Local model/ }).click();
  }

  test("a real local match can be corrected, while split rules and approvals stay in the browser", async t => {
    const tools = await workspace(t, 375);
    const { page, click, fits, total } = tools;
    const sent = [];
    page.on("request", req => { if (req.url().endsWith("/api/buddy")) sent.push(req.postDataJSON()); });
    const ask = async text => {
      await page.getByLabel("Ask Buddy").fill(text);
      await click("Send question");
    };
    await ask("Are we square?");
    assert.equal(sent.length, 0);
    await click("Clear conversation");
    await enableModel(tools);
    await click("Are we square?");
    await page.getByText(/Local model matched “Roommate balance”/).waitFor({ timeout: 18000 });
    assert.deepEqual(sent, [{ question: "Are we square?" }]);
    assert.match(await page.locator(".answer").innerText(), /\$584\.75/);
    await page.getByText("Show calculation").click();
    await fits();
    await page.getByLabel("Choose calculation").selectOption("largest");
    assert.match(await page.locator(".answer").last().innerText(), /Housing.*85%/);
    await ask("Split Kroger under the every share rule");
    await page.locator(".answer").last().getByRole("button", { name: /Kroger/ }).click();
    assert.equal(await page.getByRole("radio", { name: /both shares/ }).isChecked(), true);
    await click("Close");
    assert.equal(sent.length, 1);
    await click("Clear conversation");
    await ask("Anything still waiting?");
    await page.getByText(/I’m not sure which figures/).waitFor();
    await click("Bills to review");
    assert.match(await page.locator(".answer").last().innerText(), /1 bill needs review.*\$84\.32/);
    assert.equal(sent.length, 2);
    assert.equal(await total(), "$1,503.50");
    await page.reload();
    await page.getByRole("button", { name: "Choose Buddy mode" }).waitFor();
    assert.match(await page.locator(".engine").innerText(), /Built-in/);
  });

  test("a missing model and a cancelled question both leave the dashboard usable", async t => {
    const tools = await workspace(t);
    const { page, click } = tools;
    await enableModel(tools);
    await page.route("**/api/buddy", route => route.fulfill({ status: 503 }));
    await click("Are we square?");
    await page.getByText(/local model is unavailable/).waitFor();
    await page.getByLabel("Choose calculation").selectOption("balance");
    assert.match(await page.locator(".answer").last().innerText(), /\$584\.75/);
    await click("Clear conversation");
    await page.unroute("**/api/buddy");
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    await page.route("**/api/buddy", async route => {
      await wait;
      await route.fulfill({ json: { intent: "balance" } }).catch(() => {});
    });
    await click("Are we square?");
    await click("Cancel");
    release();
    await click("Compare months");
    assert.match(await page.locator(".answer").innerText(), /December.*November/);
    assert.equal(await page.locator(".answer").count(), 1);
  });
}
