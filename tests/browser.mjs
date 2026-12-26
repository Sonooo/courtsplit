// Exercise the actual Pages artifact under its repository path.
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import assert from "node:assert/strict";

const base = process.env.NEXT_PUBLIC_BASE_PATH || "/courtsplit";
const types = {
  ".html": "text/html; charset=utf-8",
  ".svg": "image/svg+xml",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};
let outage = false;
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (!path.startsWith(base + "/")) return res.writeHead(404).end();
  if (outage) return res.writeHead(503).end();
  const file = path.slice(base.length + 1) || "index.html";
  if (!/^[a-zA-Z0-9_./-]+$/.test(file) || file.includes(".."))
    return res.writeHead(404).end();
  try {
    const bytes = await readFile("out/" + file);
    res
      .writeHead(200, { "Content-Type": types[extname(file)] || "text/plain" })
      .end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await readFile("out/index.html");
const browser = await chromium.launch({ channel: "chrome" });
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const root =
    process.env.COURTSPLIT_TEST_URL ||
    "http://127.0.0.1:" + server.address().port + base + "/";
  const options = {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  };
  const context = await browser.newContext(options);
  context.setDefaultTimeout(15000);
  const errors = [];
  function monitor(page) {
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
  }
  context.on("page", monitor);
  const p = await context.newPage();
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const fill = (name, text) => p.getByLabel(name).fill(text);
  await p.goto(root);
  await p.getByText("Who pays whom").waitFor();
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  assert.equal(await p.locator('a[href^="upi:"]').count(), 0);
  assert.equal(await p.getByText("Share payment link").count(), 0);
  for (const width of [320, 390, 768, 1280]) {
    await p.setViewportSize({ width, height: 840 });
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
  }
  await p.setViewportSize(options.viewport);
  await click("New session");
  await fill("Venue", "Local Arena");
  await fill("Court fee", "600");
  await fill("Shuttle cost", "90");
  await click("Import from Playo");
  await fill("Player names", "Asha (Host)\nRavi\nRavi");
  await p.getByText("Duplicate").waitFor();
  await click("Import 2 players");
  await fill("Player 1 hours", "2");
  await fill("Player 1 paid upfront", "690");
  await click("Options for Asha");
  await fill("UPI ID (optional)", "old@bank");
  await click("Done");
  await fill("Player 1 name", "Anita");
  await click("Share payment link");
  await p.getByLabel("Game host").selectOption({ label: "Anita" });
  assert.equal(await p.getByLabel("Host UPI ID").inputValue(), "");
  await fill("Host UPI ID", "example@bank");
  const link = await p.getByText("Preview player page").getAttribute("href");
  assert.ok(link.startsWith(root + "#split="));
  await click("Close");
  const recipient = await browser.newContext(options);
  recipient.on("page", monitor);
  const q = await recipient.newPage();
  await q.goto(link);
  const pay = q.getByRole("link", { name: /Pay .*245 for Ravi/ });
  const upi = new URL(await pay.getAttribute("href"));
  assert.equal(upi.protocol, "upi:");
  assert.equal(upi.searchParams.get("pa"), "example@bank");
  assert.equal(upi.searchParams.get("am"), "245.00");
  assert.equal(
    await q.evaluate(() => localStorage.getItem("courtsplit.v1")),
    null,
  );
  await q.goto(root + "#split=invalid");
  await q.getByText("This link is incomplete or invalid").waitFor();
  assert.equal(await q.locator('a[href^="upi:"]').count(), 0);
  await recipient.close();
  console.log("PASS mobile layout, roster, shared amount, recipient isolation");
  const second = await context.newPage();
  await second.goto(root);
  await second.getByText("Who pays whom").waitFor();
  await fill("Venue", "Edited Arena");
  await second.getByText("Load latest").waitFor();
  await second.getByLabel("Venue").fill("Stale edit");
  await second.getByText("Load latest").click();
  await second.waitForFunction(
    () =>
      document.querySelector('input[placeholder="Court name"]').value ===
      "Edited Arena",
  );
  await second.close();
  await context.setOffline(true);
  await p.reload();
  await p.getByText("Who pays whom").waitFor();
  assert.equal(await p.getByLabel("Venue").inputValue(), "Edited Arena");
  await context.setOffline(false);
  if (!process.env.COURTSPLIT_TEST_URL) {
    outage = true;
    await p.reload();
    await p.getByText("Who pays whom").waitFor();
    outage = false;
  }
  console.log("PASS stale tab protection and cached navigation");
  await click("History");
  const download = p.waitForEvent("download");
  await click("Back up");
  const file = await download;
  const backup = await readFile(await file.path());
  await click("Repeat Edited Arena");
  assert.equal(await p.getByLabel("Court fee").inputValue(), "");
  assert.equal(await p.getByLabel("Player 1 paid upfront").inputValue(), "");
  await click("History");
  await p.getByLabel("Delete Edited Arena").last().click();
  await p.getByLabel("Choose backup").setInputFiles({
    name: "restore.json",
    mimeType: "application/json",
    buffer: backup,
  });
  // File.text() and the restore confirmation finish after setInputFiles.
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  await p.getByText("Share payment link", { exact: true }).waitFor();
  assert.equal(await p.getByLabel("Player 1 paid upfront").inputValue(), "690");
  await p.evaluate(() => localStorage.setItem("courtsplit.v1", "invalid"));
  await p.reload();
  await p.getByText("Reset history").waitFor();
  assert.equal(
    await p.evaluate(() => localStorage.getItem("courtsplit.v1")),
    "invalid",
  );
  await click("Reset history");
  await p.getByText("Reset history").waitFor({ state: "hidden" });
  await p.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await fill("Venue", "Temporary");
  await p.getByText("Retry save").waitFor();
  assert.equal(await p.getByLabel("Venue").inputValue(), "Temporary");
  const blocked = await browser.newContext(options);
  blocked.on("page", monitor);
  await blocked.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Denied", "SecurityError");
      },
    });
  });
  const denied = await blocked.newPage();
  await denied.goto(root);
  await denied.getByText(/Browser storage is unavailable/).waitFor();
  await denied.getByLabel("Venue").fill("Temporary");
  await denied.getByText("Back up this tab").waitFor();
  await blocked.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS repeat, backup/restore, damaged history and quota failures",
  );
} finally {
  await browser.close();
  server.close();
}
