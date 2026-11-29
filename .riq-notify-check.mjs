import { chromium } from "@playwright/test";
import fs from "node:fs";

const base = "http://localhost:3100";
const stamp = Date.now().toString().slice(-6);
const borrower = {
  name: `Nisha Rao ${stamp}`,
  email: `nisha.rao.${stamp}@example.com`,
  phone: "9812345678",
  password: "TestPass1234",
};
const shots = "/tmp/riq-check";
fs.mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ headless: true });
const log = (...a) => console.log("[notify]", ...a);

async function registerAndRequest() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  await p.goto(`${base}/login`, { waitUntil: "networkidle" });
  await p.getByRole("group", { name: "Choose portal" }).getByRole("button", { name: /Borrower/ }).click();
  await p.getByRole("button", { name: "Apply as borrower" }).click();
  await p.getByLabel("Full name").fill(borrower.name);
  await p.getByLabel("Mobile").fill(borrower.phone);
  await p.getByLabel("Pincode").fill("400058");
  await p.getByLabel("Pincode").blur();
  await p.waitForTimeout(1200);
  await p.getByLabel("City").fill("Mumbai");
  await p.getByLabel("State").fill("Maharashtra");
  await p.locator("#email").fill(borrower.email);
  await p.locator("#password").fill(borrower.password);
  await p.getByRole("checkbox", { name: /synthetic data/i }).check();
  await p.getByRole("button", { name: "Create borrower account" }).click();
  await p.waitForURL(/\/borrower/, { timeout: 60000, waitUntil: "commit" });
  await p.getByRole("button", { name: /Request funds/ }).first().waitFor({ timeout: 30000 });
  await p.getByRole("button", { name: /Request funds/ }).first().click();
  await p.getByLabel("How much do you need?").fill("40000");
  await p.getByLabel("What is it for?").fill("New sewing machines for the shop.");
  await p.getByRole("button", { name: /Submit request/ }).click();
  await p.getByText("Request submitted").waitFor({ timeout: 20000 });
  const text = await p.getByText(/Request received, RIQ-LN-/).innerText();
  const reference = text.match(/RIQ-LN-\d{4}-[A-Z0-9]+/)[0];
  log("request:", reference);
  await ctx.close();
  return reference;
}

async function login(email, password, borrowerMode = false) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  await p.goto(`${base}/login`, { waitUntil: "networkidle" });
  if (borrowerMode) {
    await p.getByRole("group", { name: "Choose portal" }).getByRole("button", { name: /Borrower/ }).click();
  }
  await p.locator("#email").fill(email);
  await p.locator("#password").fill(password);
  await p.locator("form").getByRole("button", { name: "Sign in" }).click();
  await p.waitForFunction((path) => location.pathname.startsWith(path), borrowerMode ? "/borrower" : "/dashboard", { timeout: 60000 });
  return { ctx, p };
}

try {
  const reference = await registerAndRequest();

  const admin = await login("executive@recoveriq.demo", "Demo@1234");
  await admin.p.getByRole("button", { name: "Notifications" }).click();
  await admin.p.getByText("New loan request").first().waitFor({ timeout: 20000 });
  const panel = await admin.p.getByText("New loan request").first().innerText();
  log("admin bell shows new request:", panel, "| reference visible:", (await admin.p.locator("body").innerText()).includes(reference));
  await admin.p.screenshot({ path: `${shots}/10-admin-new-request-notification.png`, fullPage: true });

  await admin.p.goto(`${base}/applications`, { waitUntil: "networkidle" });
  const card = admin.p.locator("article").filter({ hasText: reference }).first();
  await card.getByRole("button", { name: "Approve" }).click();
  await admin.p.locator("#sanctioned").fill("40000");
  await admin.p.locator("#note").fill("Verified income and repayment history.");
  await admin.p.getByRole("button", { name: /Approve and set EMI/ }).click();
  await admin.p.getByText(new RegExp(`${reference} approved`)).waitFor({ timeout: 20000 });
  log("approved", reference);
  await admin.ctx.close();

  const borrowerPage = await login(borrower.email, borrower.password, true);
  await borrowerPage.p.goto(`${base}/borrower/notifications`, { waitUntil: "networkidle" });
  await borrowerPage.p.getByText("Your funds are approved").waitFor({ timeout: 20000 });
  const notifText = await borrowerPage.p.locator("body").innerText();
  log("borrower notifications page works:", notifText.includes("Your funds are approved"), "| reference:", notifText.includes(reference));
  await borrowerPage.p.screenshot({ path: `${shots}/11-borrower-notifications-page.png`, fullPage: true });
  await borrowerPage.ctx.close();

  console.log(JSON.stringify({ reference, adminNotified: true, borrowerNotificationsPage: true }, null, 2));
} finally {
  await browser.close();
}
