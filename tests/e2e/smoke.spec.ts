import { expect, test } from "@playwright/test";

async function login(page: import("@playwright/test").Page, email = "executive@recoveriq.demo") {
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("Demo@1234");
  await page.getByRole("button", { name: /^Sign in$/ }).click();
}

test("public landing page presents the product", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("One case file");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("overdue");
  await expect(page.getByText("One case. One trail. Full visibility.").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Open the demo/i }).first()).toBeVisible();
  await expect(page.getByText("The recovery trail").first()).toBeVisible();

  // The page stays scannable: no wall of sections and cards. The scroll-driven
  // engine adds height without adding copy, so the word count is the real guard.
  const words = await page.evaluate(() => document.body.innerText.split(/\s+/).filter(Boolean).length);
  expect(words).toBeLessThan(1000);
  const screens = await page.evaluate(() => document.body.scrollHeight / window.innerHeight);
  expect(screens).toBeLessThan(13);
});

test("invalid credentials are rejected", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#email").fill("executive@recoveriq.demo");
  await page.locator("#password").fill("wrong-password");
  await page.getByRole("button", { name: /^Sign in$/ }).click();
  await expect(page.getByText("Email or password is incorrect.").first()).toBeVisible();
});

test("executive can open the command centre and drill into a case", async ({ page }) => {
  await login(page);
  await page.waitForURL("**/dashboard");
  await expect(page.getByRole("heading", { name: "Recovery, in one view." })).toBeVisible();
  await expect(page.getByText("Recovery this month")).toBeVisible();
  await expect(page.getByText("Where the book sits")).toBeVisible();
  await expect(page.getByText("Recovery trend")).toBeVisible();

  await page.goto("/portfolio");
  await expect(page.getByRole("heading", { name: /Every account/i })).toBeVisible();
  const firstCase = page.locator('a[href^="/portfolio/"]').first();
  await expect(firstCase).toBeVisible({ timeout: 15000 });
  await firstCase.click();
  await page.waitForURL(/\/portfolio\/[a-z0-9]+/);
  await expect(page.getByRole("tab", { name: /Risk/ })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("Recovery trajectory")).toBeVisible();
  await page.getByRole("tab", { name: /Risk/ }).click();
  await expect(page.getByText("Explainable score")).toBeVisible();
});

test("agent is scoped to assigned cases and cannot assign", async ({ page }) => {
  await login(page, "agent@recoveriq.demo");
  await page.waitForURL("**/agent");
  await expect(page.getByText("Today's prioritised worklist")).toBeVisible();

  const response = await page.request.get("/api/cases?pageSize=5&status=OPEN");
  expect(response.ok()).toBe(true);
  const body = await response.json();
  expect(body.data.total).toBeGreaterThan(0);
  for (const row of body.data.rows) {
    expect(row.assignedAgent?.name).toBe("Arjun Mehta");
  }

  const caseId = body.data.rows[0].id;
  const denied = await page.request.post(`/api/cases/${caseId}/assign`, {
    data: { agentId: "any-agent" },
  });
  expect(denied.status()).toBe(403);

  const exportDenied = await page.request.get("/api/export/cases");
  expect(exportDenied.status()).toBe(403);

  const compliance = await page.request.get("/compliance", { maxRedirects: 0 });
  expect(compliance.status()).toBe(307);
  expect(compliance.headers()["location"]).toContain("denied=compliance");
});

test("digital signal board cross-filters and inspects", async ({ page }) => {
  await login(page);
  await page.waitForURL("**/dashboard");
  await page.goto("/digital");
  await expect(page.getByRole("heading", { name: "Digital signal board" })).toBeVisible();

  await page.getByRole("button", { name: "WhatsApp", exact: true }).click();
  await expect(page.getByText("22 sends")).toBeVisible();

  await page.getByRole("button", { name: "7D", exact: true }).click();
  await expect(page.getByText(/Filters: WhatsApp · 7D/)).toBeVisible();

  await page.getByRole("button", { name: /^Clicked/ }).first().click();
  await expect(page.getByText("Clicked · 7")).toBeVisible();
});

test("sandbox payment verifies and updates the shared case", async ({ page }) => {
  await login(page);
  await page.waitForURL("**/dashboard");
  const list = await page.request.get("/api/cases?pageSize=5&status=OPEN&channel=FIELD");
  const body = await list.json();
  const record = body.data.rows[0];
  expect(record).toBeTruthy();

  const linkResponse = await page.request.post(`/api/cases/${record.id}/payment-link`, {
    data: { amount: 1000, channel: "LINK" },
  });
  expect(linkResponse.ok()).toBe(true);
  const link = await linkResponse.json();
  const token = link.data.url.split("/").pop();

  await page.goto(`/pay/${token}`);
  await expect(page.getByText("Amount due")).toBeVisible();
  await expect(page.getByText("Your payment at a glance")).toBeVisible();
  await expect(page.getByText("Common questions", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await expect(page.getByText("Payment verified")).toBeVisible({ timeout: 15000 });
});
