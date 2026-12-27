import { testRouter } from "./router.mjs";

import { chromium } from "playwright";
import { spawn } from "node:child_process";
import {
  writeFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { once } from "node:events";
const dir = mkdtempSync(join(tmpdir(), "netvoy-"));
const file = join(dir, "e2e.db"),
  port = 33871,
  base = "http://127.0.0.1:" + port;
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    String(port),
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      NETVOY_MASTER_KEY: randomUUID(),
      NETVOY_DB_PATH: file,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
);
let browser, page;
try {
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw Error("Server gagal");
    if (await fetch(base + "/api/auth/status").catch(() => null)) break;
    await new Promise((r) => setTimeout(r, 150));
  }
  assert(existsSync(file));
  browser = await chromium.launch(
    existsSync(chromium.executablePath())
      ? { executablePath: chromium.executablePath() }
      : { channel: "chrome" },
  );
  const ctx = await browser.newContext({
    baseURL: base,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const external = [],
    errors = [];
  await ctx.route("**/*", (route) => {
    const url = route.request().url();
    if (new URL(url).origin === base) return route.continue();
    external.push(url);
    return route.abort();
  });
  page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", async (d) => {
    await d.accept();
  });
  await page.addInitScript(() => {
    window.print = () => {
      window.printed = true;
    };
  });
  const api = ctx.request;
  const get = async (path) =>
    (await (await api.get("/api/" + path)).json()).data;
  const post = (path, data = {}) => api.post("/api/" + path, { data });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const link = (name) => page.getByRole("link", { name, exact: true }).click();
  const fill = (name, value) =>
    page.locator('[name="' + name + '"]').fill(value);
  const visible = (value) =>
    page.getByText(value, { exact: true }).first().waitFor();
  const password = randomUUID();
  assert.equal((await api.get("/api/routers")).status(), 401);
  await page.goto("/");
  await page.waitForURL("**/setup");
  async function checkLogo(file) {
    const logo = page.locator('img[alt="Netvoy"]:visible');
    await logo.waitFor();
    assert.equal(await logo.getAttribute("src"), "/icons/" + file + ".png");
    await logo.evaluate((img) => img.decode());
  }
  await checkLogo("orbit");
  const theme = () => page.locator("html").getAttribute("data-theme");
  assert.equal(await theme(), "dark");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  const dots = page.locator(".dot-field");
  await page.waitForFunction(
    () => document.querySelector("canvas")?.width >= innerWidth,
  );
  const still = await dots.evaluate((canvas) => canvas.toDataURL());
  await page.waitForTimeout(250);
  assert.ok((await dots.evaluate((canvas) => canvas.toDataURL())) === still);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert.equal(await theme(), "dark");
  await fill("businessName", "Warung Uji");
  await fill("username", "uji");
  await fill("password", password);
  await click("Create Admin Account");
  await visible("Hello, Warung Uji");
  await checkLogo("netvoy");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  assert.equal((await api.get("/manifest.json")).status(), 200);
  assert.equal(
    (
      await post("auth/setup", { businessName: "X", username: "x", password })
    ).status(),
    409,
  );
  const cookie = (await ctx.cookies()).find((c) => c.name === "netvoy_session");
  assert(cookie.httpOnly && cookie.sameSite === "Lax");
  assert.equal(await theme(), "dark");
  await click("Switch to Indonesian");
  await visible("Halo, Warung Uji");
  await page.reload();
  await visible("Halo, Warung Uji");
  await click("Ganti ke Bahasa Inggris");
  await visible("Hello, Warung Uji");
  await click("Log out");
  await page.waitForURL("**/login");
  assert.equal(await theme(), "dark");
  await page.goto("/vouchers");
  await page.waitForURL("**/login");
  assert.equal(
    (
      await post("auth/login", { username: "uji", password: "salah123" })
    ).status(),
    401,
  );
  await fill("username", "uji");
  await fill("password", password);
  await click("Show password");
  assert.equal(await page.locator("#password").getAttribute("type"), "text");
  await click("Hide password");
  await click("Sign In");
  await visible("Hello, Warung Uji");
  await checkLogo("netvoy");
  console.log("Setup, login, proteksi OK");
  await link("Devices");
  await click("+ Add Device");
  assert.equal(
    await page
      .locator("dialog")
      .evaluate((el) => getComputedStyle(el).animationName),
    "enter",
  );
  await fill("name", "Pusat");
  await click("Save");
  await click("Test Connection");
  await click("Check Health");
  await visible("Battery voltage");
  await page
    .getByRole("status")
    .filter({ hasText: "Simulasi terhubung" })
    .waitFor();
  const [r] = await get("routers");
  const real = await (
    await post("routers", {
      name: "Router Uji",
      adapterType: "mikrotik",
      host: "127.0.0.1",
      port: 1,
      username: "test",
      password,
    })
  ).json();
  assert(real.ok && !JSON.stringify(real).includes("password"));
  const db = new Database(file, { readonly: true });
  assert.equal(db.pragma("journal_mode", { simple: true }), "wal");
  assert(
    !db
      .prepare("SELECT password_encrypted FROM routers WHERE id=?")
      .get(real.data.id)
      .password_encrypted.includes(password),
  );
  db.close();
  assert.equal(
    (await get("routers/" + real.data.id + "/health")).status,
    "offline",
  );
  assert.equal(
    (await api.delete("/api/routers/" + real.data.id)).status(),
    200,
  );
  await link("Packages");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await click("+ Add Package");
  assert.equal(
    await page
      .locator("dialog")
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await fill("name", "Satu Jam");
  await fill("priceIdr", "3000");
  await click("Save");
  await visible("Satu Jam");
  const [p] = await get("packages");
  for (const count of [0, 101])
    assert.equal(
      (
        await post("vouchers/generate", {
          routerId: r.id,
          packageId: p.id,
          count,
        })
      ).status(),
      400,
    );
  await link("Vouchers");
  await fill("count", "5");
  await fill("prefix", "NV-");
  assert.equal(await page.locator(".total code").textContent(), "Rp 15.000");
  await click("Create Now");
  await visible("Print Vouchers");
  const list = await get("vouchers");
  assert.equal(new Set(list.map((v) => v.code)).size, 5);
  await click("Copy WA Text");
  await page.waitForFunction(async () =>
    (await navigator.clipboard.readText()).includes("Rp 3.000"),
  );
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  assert(list.every((v) => clip.includes(v.code)));
  for (const size of ["58mm", "80mm", "A4"]) {
    await click(size === "A4" ? "Print A4 Sheet" : "Print Thermal " + size);
    await page.emulateMedia({ media: "print" });
    assert(await page.evaluate(() => window.printed));
    assert.equal(await page.locator(".sheet section:visible").count(), 5);
    const branding = page.locator(
      size === "A4"
        ? '.sheet footer img[alt="Netvoy"]:visible'
        : ".thermal-brand:visible",
    );
    assert.equal(await branding.count(), 5);
    if (size === "A4") await branding.first().evaluate((img) => img.decode());
    else assert.equal(await branding.first().textContent(), "Netvoy");
    assert.equal(
      await page.locator(".ticket-head b").first().textContent(),
      "Warung Uji",
    );
    assert.equal(await page.locator("aside:visible,button:visible").count(), 0);
    const width = (await page.locator(".sheet").boundingBox()).width;
    if (size !== "A4")
      assert(Math.abs(width - (parseInt(size) * 96) / 25.4) < 1);
    const pdf = await page.pdf({
      preferCSSPageSize: true,
      ...(size === "A4" ? { format: "A4" } : { width: size, height: "400mm" }),
    });
    assert(pdf.length > 5000);
    if (process.env.NETVOY_TEST_PDF)
      writeFileSync(join(process.env.NETVOY_TEST_PDF, size + ".pdf"), pdf);
    await page.emulateMedia({ media: "screen" });
  }
  console.log("Router, paket, 5 voucher, WA, PDF 58/80/A4 OK");
  await click("Close");
  await click("Simulate Login");
  await page
    .getByText(/Left .*min/)
    .first()
    .waitFor();
  await link("Devices");
  await click("View Active Users");
  await visible(list[0].code);
  await click("Disconnect");
  await visible("No active users.");
  await click("Close");
  await link("Vouchers");
  await click("Revoke");
  await page.locator("article .revoked").waitFor();
  await click("Revoked");
  await page.locator("article .revoked").waitFor();
  assert.equal((await get("vouchers?status=expired")).length, 1);
  await link("Overview");
  await visible("5 pcs");
  await visible("Rp 15.000");
  await link("Reports");
  await visible("5 transactions");
  await click("7 Days");
  const downloading = page.waitForEvent("download");
  await link("Download CSV");
  const csv = readFileSync(await (await downloading).path(), "utf8");
  assert.equal(csv.split("\r\n").length, 6);
  assert.equal((await get("reports/sales")).total, 15000);
  assert(list.every((v) => csv.includes(v.code)));
  await link("Settings");
  await fill("note", "Terima kasih");
  await click("Save");
  await page.waitForFunction(
    async () =>
      (await (await fetch("/api/settings")).json()).data.note ===
      "Terima kasih",
  );
  const portalRes = await api.get("/api/portal/download");
  assert.equal(portalRes.status(), 200);
  const portalHtml = await portalRes.text();
  assert(
    portalHtml.includes("$(link-login-only)") &&
      portalHtml.includes("Warung Uji") &&
      portalHtml.includes("Satu Jam"),
  );
  const backupInfo = await get("backup/info");
  assert.equal(backupInfo.counts.vouchers, 5);
  const backupRes = await api.get("/api/backup/download");
  assert.equal(backupRes.status(), 200);
  const backupBuf = await backupRes.body();
  assert(backupBuf.subarray(0, 15).toString("ascii") === "SQLite format 3");
  const badRestore = await api.post("/api/backup/restore", {
    data: Buffer.from("not-a-sqlite-file"),
  });
  assert.equal(badRestore.status(), 400);
  await fill("note", "Sementara");
  await click("Save");
  await page.waitForFunction(
    async () =>
      (await (await fetch("/api/settings")).json()).data.note === "Sementara",
  );
  const goodRestore = await api.post("/api/backup/restore", {
    multipart: {
      file: {
        name: "netvoy-backup.db",
        mimeType: "application/x-sqlite3",
        buffer: backupBuf,
      },
    },
  });
  assert.equal(goodRestore.status(), 200);
  assert.equal((await get("settings")).note, "Terima kasih");
  const cashierPass = randomUUID();
  const opRes = await post("operators", {
    username: "kasir1",
    password: cashierPass,
    role: "cashier",
  });
  assert.equal(opRes.status(), 200);
  const opsList = await get("operators");
  assert(
    opsList.some((o) => o.username === "kasir1" && o.role === "cashier") &&
      !JSON.stringify(opsList).includes("password"),
  );
  const cashierId = opsList.find((o) => o.username === "kasir1").id;
  const selfId = opsList.find((o) => o.username === "uji").id;
  assert.equal((await api.delete("/api/operators/" + selfId)).status(), 400);
  assert.equal(
    (await post("auth/login", { username: "kasir1", password: cashierPass }))
      .status(),
    200,
  );
  assert.equal((await post("packages", { name: "X", durationMinutes: 60, priceIdr: 1000 })).status(), 403);
  assert.equal((await post("routers", { name: "X", adapterType: "mock" })).status(), 403);
  assert.equal((await api.get("/api/backup/download")).status(), 403);
  assert.equal((await api.get("/api/operators")).status(), 403);
  assert.equal(
    (
      await post("vouchers/generate", {
        routerId: r.id,
        packageId: p.id,
        count: 1,
      })
    ).status(),
    200,
  );
  assert.equal(
    (await post("auth/login", { username: "uji", password })).status(),
    200,
  );
  assert.equal((await api.delete("/api/operators/" + cashierId)).status(), 200);
  const secretToken = "999999:SECRET-TOKEN-DO-NOT-LEAK";
  await api.patch("/api/settings", {
    data: { voltageThreshold: "15", telegramBotToken: secretToken },
  });
  const sAfter = await get("settings");
  assert(
    sAfter.telegramConfigured === true &&
      !JSON.stringify(sAfter).includes(secretToken),
  );
  assert.equal((await get("routers/" + r.id + "/health")).status, "warning");
  await api.patch("/api/settings", { data: { voltageThreshold: "11.5" } });
  assert.equal((await get("routers/" + r.id + "/health")).status, "online");
  await page.setViewportSize({ width: 360, height: 740 });
  await checkLogo("orbit");
  assert.equal(await theme(), "dark");
  for (const name of [
    "Overview",
    "Vouchers",
    "Packages",
    "Devices",
    "Reports",
  ]) {
    await link(name);
    await page
      .locator("h1")
      .getByText(name, { exact: true })
      .or(page.locator("h1").filter({ hasText: name }))
      .first()
      .waitFor();
    await page.waitForTimeout(200);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name,
    );
  }
  await link("Vouchers");
  await fill("count", "100");
  await fill("prefix", "NV-");
  await click("Create Now");
  await visible("Print Vouchers");
  assert.equal(await page.locator(".sheet section").count(), 100);
  await click("Print A4 Sheet");
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.locator("aside:visible,button:visible").count(), 0);
  const batch = await page.pdf({ preferCSSPageSize: true });
  assert(
    (batch.toString("latin1").match(/\/Type \/Page\b/g) || []).length >= 4,
  );
  if (process.env.NETVOY_TEST_PDF)
    writeFileSync(join(process.env.NETVOY_TEST_PDF, "batch.pdf"), batch);
  await testRouter({ get, post, packageId: p.id, password });
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    "Kick, cabut, laporan, CSV, pengaturan, mobile OK. Request eksternal 0.",
  );
} catch (e) {
  console.error(
    await page
      ?.locator("body")
      .innerText({ timeout: 1000 })
      .catch(() => ""),
  );
  throw e;
} finally {
  await browser?.close();
  if (server.exitCode === null) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}
