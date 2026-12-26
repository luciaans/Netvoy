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
  await click("Buat Akun Admin");
  await visible("Halo, Warung Uji");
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
  await click("Keluar");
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
  await click("Tampilkan kata sandi");
  assert.equal(await page.locator("#password").getAttribute("type"), "text");
  await click("Sembunyikan kata sandi");
  await click("Masuk");
  await visible("Halo, Warung Uji");
  await checkLogo("netvoy");
  console.log("Setup, login, proteksi OK");
  await link("Perangkat");
  await click("+ Tambah Perangkat");
  assert.equal(
    await page
      .locator("dialog")
      .evaluate((el) => getComputedStyle(el).animationName),
    "enter",
  );
  await fill("name", "Pusat");
  await click("Simpan");
  await click("Tes Koneksi");
  await click("Cek Kondisi");
  await visible("Tegangan aki");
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
  await link("Paket");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await click("+ Tambah Paket");
  assert.equal(
    await page
      .locator("dialog")
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await fill("name", "Satu Jam");
  await fill("priceIdr", "3000");
  await click("Simpan");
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
  await link("Voucher");
  await fill("count", "5");
  await fill("prefix", "NV-");
  assert.equal(await page.locator(".total code").textContent(), "Rp 15.000");
  await click("Buat Sekarang");
  await visible("Cetak Voucher");
  const list = await get("vouchers");
  assert.equal(new Set(list.map((v) => v.code)).size, 5);
  await click("Salin Teks WA");
  await page.waitForFunction(async () =>
    (await navigator.clipboard.readText()).includes("Rp 3.000"),
  );
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  assert(list.every((v) => clip.includes(v.code)));
  for (const size of ["58mm", "80mm", "A4"]) {
    await click("Cetak " + (size === "A4" ? "Kertas " : "Thermal ") + size);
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
  await click("Tutup");
  await click("Simulasi Login");
  await page
    .getByText(/Sisa .*menit/)
    .first()
    .waitFor();
  await link("Perangkat");
  await click("Lihat User Aktif");
  await visible(list[0].code);
  await click("Putus");
  await visible("Tidak ada user aktif.");
  await click("Tutup");
  await link("Voucher");
  await click("Cabut");
  await page.locator("article .revoked").waitFor();
  await click("Dicabut");
  await page.locator("article .revoked").waitFor();
  assert.equal((await get("vouchers?status=expired")).length, 1);
  await link("Ringkasan");
  await visible("5 pcs");
  await visible("Rp 15.000");
  await link("Laporan");
  await visible("5 transaksi");
  await click("7 Hari");
  const downloading = page.waitForEvent("download");
  await link("Unduh CSV");
  const csv = readFileSync(await (await downloading).path(), "utf8");
  assert.equal(csv.split("\r\n").length, 6);
  assert.equal((await get("reports/sales")).total, 15000);
  assert(list.every((v) => csv.includes(v.code)));
  await link("Pengaturan");
  await fill("note", "Terima kasih");
  await click("Simpan");
  await page.waitForFunction(
    async () =>
      (await (await fetch("/api/settings")).json()).data.note ===
      "Terima kasih",
  );
  await page.setViewportSize({ width: 360, height: 740 });
  await checkLogo("orbit");
  assert.equal(await theme(), "dark");
  for (const name of [
    "Ringkasan",
    "Voucher",
    "Paket",
    "Perangkat",
    "Laporan",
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
  await link("Voucher");
  await fill("count", "100");
  await fill("prefix", "NV-");
  await click("Buat Sekarang");
  await visible("Cetak Voucher");
  assert.equal(await page.locator(".sheet section").count(), 100);
  await click("Cetak Kertas A4");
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
