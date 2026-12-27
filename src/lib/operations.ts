import { randomUUID } from "node:crypto";
import { check, db, rows, run, settings, setting, Failure } from "./db";
import { field } from "./input";
import { devices, health, routers } from "./routers";
import { packages, vouchers } from "./vouchers";
import type { Sales } from "./models";
import { buildPortalHtml } from "./portal";
import { createBackupBuffer, getBackupInfo } from "./backup";
import { encrypt, hash } from "./crypto";
import type { SessionUser } from "./auth";
import { sendTestTelegram } from "./alerts";
const source =
  " FROM transactions t JOIN vouchers v ON v.id=t.voucher_id WHERE date(t.created_at,'localtime') BETWEEN ? AND ?";
function sales(from: string, to: string): Sales {
  const packages = rows<Sales["packages"][number]>(
    "SELECT v.package_name name,count(*) count,sum(t.amount_idr) total" +
      source +
      " GROUP BY v.package_id,v.package_name ORDER BY total DESC",
    from,
    to,
  );
  return {
    packages,
    count: packages.reduce((n, p) => n + p.count, 0),
    total: packages.reduce((n, p) => n + p.total, 0),
  };
}
function csv(from: string, to: string) {
  const lines = rows<Record<string, string | number>>(
    "SELECT datetime(t.created_at,'localtime') tanggal,v.code kode,v.package_name paket,t.amount_idr rupiah,t.payment_method metode" +
      source +
      " ORDER BY t.rowid",
    from,
    to,
  );
  const quote = (value: string | number) =>
    '"' +
    String(value)
      .replace(/^([\s]*[=+@-])/, "'$1")
      .replaceAll('"', '""') +
    '"';
  const content = [
    "Tanggal,Kode,Paket,Rupiah,Metode",
    ...lines.map((line) => Object.values(line).map(quote).join(",")),
  ];
  return new Response("\ufeff" + content.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="netvoy-' + from + "-" + to + '.csv"',
      "Cache-Control": "no-store",
    },
  });
}
function validDate(s: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s)
  );
}
export async function operations(
  method: string,
  path: string[],
  b: Record<string, unknown>,
  q: URLSearchParams,
  actor: SessionUser,
) {
  const [resource, id, action] = path;
  check(path.length <= 3);
  const isAdmin = actor.role === "admin";
  run(
    "UPDATE vouchers SET status='expired' WHERE status='active' AND expires_at<=datetime('now')",
  );
  if (resource === "routers") {
    check(
      isAdmin || (method === "GET" && !id && !action),
      "Hanya admin",
      403,
    );
    return routers(method, id, action, b);
  }
  if (resource === "packages" && !action) {
    check(isAdmin || (method === "GET" && !id), "Hanya admin", 403);
    return packages(method, id, b);
  }
  if (resource === "vouchers") return vouchers(method, id, action, b, q);
  if (resource === "operators") {
    check(isAdmin, "Hanya admin", 403);
    if (method === "GET" && !id)
      return rows<{
        id: string;
        username: string;
        role: "admin" | "cashier";
        createdAt: string;
      }>(
        "SELECT id,username,role,created_at createdAt FROM admins ORDER BY created_at ASC",
      );
    if (method === "POST" && !id) {
      const username = field(b.username),
        password = field(b.password, true),
        role = b.role === "admin" ? "admin" : "cashier";
      check(password.length >= 8, "Kata sandi minimal 8 karakter");
      check(
        !rows("SELECT 1 FROM admins WHERE username=?", username).length,
        "Nama pengguna sudah digunakan",
        409,
      );
      const newId = randomUUID();
      run(
        "INSERT INTO admins(id,username,password_hash,role) VALUES(?,?,?,?)",
        newId,
        username,
        hash(password),
        role,
      );
      return rows(
        "SELECT id,username,role,created_at createdAt FROM admins WHERE id=?",
        newId,
      )[0];
    }
    if (method === "DELETE" && id) {
      check(id !== actor.id, "Tidak bisa menghapus akun sendiri");
      const [target] = rows<{ role: string }>(
        "SELECT role FROM admins WHERE id=?",
        id,
      );
      check(target, "Operator tidak ditemukan", 404);
      if (target.role === "admin") {
        const adminCount =
          rows<{ n: number }>(
            "SELECT count(*) n FROM admins WHERE role='admin'",
          )[0]?.n ?? 0;
        check(adminCount > 1, "Minimal harus ada 1 admin");
      }
      run("DELETE FROM admins WHERE id=?", id);
      return { deleted: true };
    }
  }
  const route = method + " " + path.join("/");
  if (route === "GET settings") {
    const s = settings();
    const { telegramBotTokenEncrypted, ...pub } = s;
    return { ...pub, telegramConfigured: !!telegramBotTokenEncrypted };
  }
  if (route === "PATCH settings") {
    check(isAdmin, "Hanya admin", 403);
    db().transaction(() => {
      if (b.businessName !== undefined)
        setting("businessName", field(b.businessName));
      if (b.note !== undefined)
        setting("note", b.note === "" ? "" : field(b.note));
      if (b.portalSubtitle !== undefined)
        setting(
          "portalSubtitle",
          b.portalSubtitle === "" ? "" : field(b.portalSubtitle),
        );
      if (b.portalContact !== undefined)
        setting(
          "portalContact",
          b.portalContact === "" ? "" : field(b.portalContact),
        );
      if (b.portalTheme === "dark" || b.portalTheme === "light")
        setting("portalTheme", b.portalTheme);
      if (b.voltageThreshold !== undefined) {
        const v = Number(b.voltageThreshold);
        check(
          Number.isFinite(v) && v >= 5 && v <= 60,
          "Ambang tegangan harus antara 5–60 V",
        );
        setting("voltageThreshold", String(v));
      }
      if (b.alertsEnabled !== undefined)
        setting("alertsEnabled", b.alertsEnabled === "1" || b.alertsEnabled === true ? "1" : "0");
      if (b.telegramChatId !== undefined)
        setting(
          "telegramChatId",
          b.telegramChatId === "" ? "" : field(b.telegramChatId),
        );
      if (typeof b.telegramBotToken === "string" && b.telegramBotToken.trim())
        setting("telegramBotTokenEncrypted", encrypt(field(b.telegramBotToken, true)));
    })();
    const s = settings();
    const { telegramBotTokenEncrypted, ...pub } = s;
    return { ...pub, telegramConfigured: !!telegramBotTokenEncrypted };
  }
  if (route === "POST alerts/test") {
    check(isAdmin, "Hanya admin", 403);
    return sendTestTelegram();
  }
  if (route === "GET backup/info") {
    check(isAdmin, "Hanya admin", 403);
    return getBackupInfo();
  }
  if (route === "GET backup/download") {
    check(isAdmin, "Hanya admin", 403);
    const { buffer, filename } = createBackupBuffer();
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/x-sqlite3",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  }
  if (route === "GET portal/download") {
    check(isAdmin, "Hanya admin", 403);
    const s = settings();
    const activePlans = rows<{
      name: string;
      durationMinutes: number;
      priceIdr: number;
    }>(
      "SELECT name,duration_minutes durationMinutes,price_idr priceIdr FROM packages WHERE is_active=1 ORDER BY price_idr ASC",
    );
    const html = buildPortalHtml({
      businessName: s.businessName || "Netvoy Hotspot",
      subtitle: s.portalSubtitle || "",
      contact: s.portalContact || "",
      theme: s.portalTheme === "light" ? "light" : "dark",
      packages: activePlans,
    });
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": 'attachment; filename="login.html"',
        "Cache-Control": "no-store",
      },
    });
  }
  const today = rows<{ day: string }>("SELECT date('now','localtime') day")[0]
    .day;
  if (route === "GET dashboard/summary") {
    const nodes = await Promise.all(devices().map(health));
    return {
      devices: nodes,
      active: nodes.reduce((n, r) => n + r.activeUsersCount, 0),
      businessName: settings().businessName,
      today: sales(today, today),
      month: sales(today.slice(0, 8) + "01", today).total,
    };
  }
  if (route === "GET reports/sales" || route === "GET reports/export") {
    const from = q.get("from") ?? today,
      to = q.get("to") ?? today;
    check(
      validDate(from) && validDate(to) && from <= to,
      "Rentang tanggal tidak valid",
    );
    return id === "sales" ? sales(from, to) : csv(from, to);
  }
  throw new Failure("Alamat tidak ditemukan", 404);
}
