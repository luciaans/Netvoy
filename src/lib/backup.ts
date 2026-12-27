import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import {
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, db, dbPath, rows, setting, settings } from "./db";

const SQLITE_HEADER = Buffer.from("SQLite format 3\0", "ascii");
const MAX_BACKUP_BYTES = 25 * 1024 * 1024;
const REQUIRED_TABLES = [
  "admins",
  "routers",
  "packages",
  "vouchers",
  "transactions",
  "app_settings",
];

export interface BackupInfo {
  sizeBytes: number;
  counts: {
    routers: number;
    packages: number;
    vouchers: number;
    transactions: number;
  };
  lastBackupAt: string | null;
}

export function getBackupInfo(): BackupInfo {
  db();
  const path = dbPath();
  let sizeBytes = 0;
  try {
    sizeBytes = statSync(path).size;
  } catch {
    sizeBytes = 0;
  }
  const count = (table: string) =>
    rows<{ n: number }>(`SELECT count(*) n FROM ${table}`)[0]?.n ?? 0;
  const s = settings();
  return {
    sizeBytes,
    counts: {
      routers: count("routers"),
      packages: count("packages"),
      vouchers: count("vouchers"),
      transactions: count("transactions"),
    },
    lastBackupAt: s.lastBackupAt ?? null,
  };
}

export function createBackupBuffer() {
  const temp = join(tmpdir(), `netvoy-backup-${randomUUID()}.db`);
  try {
    const escaped = temp.replaceAll("'", "''");
    db().exec(`VACUUM INTO '${escaped}'`);
    const buffer = readFileSync(temp);
    const stamp = new Date().toISOString().slice(0, 10);
    setting("lastBackupAt", new Date().toISOString());
    return { buffer, filename: `netvoy-backup-${stamp}.db` };
  } finally {
    rmSync(temp, { force: true });
  }
}

export function restoreBackupBuffer(buf: Buffer): BackupInfo {
  check(buf.length > 100 && buf.length <= MAX_BACKUP_BYTES, "File backup tidak valid");
  check(
    buf.subarray(0, SQLITE_HEADER.length).equals(SQLITE_HEADER),
    "File bukan database SQLite yang valid",
  );

  const temp = join(tmpdir(), `netvoy-restore-${randomUUID()}.db`);
  try {
    writeFileSync(temp, buf);
    const probe = new Database(temp, { readonly: true });
    try {
      const integrity = probe.pragma("integrity_check", { simple: true });
      check(integrity === "ok", "Database backup rusak atau korup");

      const tables = new Set(
        probe
          .prepare<[], { name: string }>(
            "SELECT name FROM sqlite_master WHERE type='table'",
          )
          .all()
          .map((t) => t.name),
      );
      for (const req of REQUIRED_TABLES) {
        check(tables.has(req), "Struktur tabel backup tidak lengkap");
      }
      const adminCount =
        probe.prepare<[], { n: number }>("SELECT count(*) n FROM admins").get()
          ?.n ?? 0;
      check(adminCount >= 1, "Backup tidak memiliki akun admin");
    } finally {
      probe.close();
    }

    const conn = db();
    const safetyPath = (dbPath() + ".pre-restore.bak").replaceAll("'", "''");
    try {
      rmSync(dbPath() + ".pre-restore.bak", { force: true });
      conn.exec(`VACUUM INTO '${safetyPath}'`);
    } catch {
      /* safety snapshot is best-effort */
    }

    const escapedTemp = temp.replaceAll("'", "''");
    conn.exec(`ATTACH DATABASE '${escapedTemp}' AS restore_src`);
    try {
      const srcAdminCols = conn
        .prepare<[], { name: string }>("PRAGMA restore_src.table_info(admins)")
        .all()
        .map((c) => c.name);
      const adminInsert = srcAdminCols.includes("role")
        ? "INSERT INTO admins(id,username,password_hash,role,created_at) SELECT id,username,password_hash,role,created_at FROM restore_src.admins;"
        : "INSERT INTO admins(id,username,password_hash,role,created_at) SELECT id,username,password_hash,'admin',created_at FROM restore_src.admins;";
      conn
        .transaction(() => {
          conn.exec(`
            DELETE FROM transactions;
            DELETE FROM vouchers;
            DELETE FROM packages;
            DELETE FROM routers;
            DELETE FROM app_settings;
            DELETE FROM admins;
            ${adminInsert}
            INSERT INTO routers SELECT * FROM restore_src.routers;
            INSERT INTO packages SELECT * FROM restore_src.packages;
            INSERT INTO vouchers SELECT * FROM restore_src.vouchers;
            INSERT INTO transactions SELECT * FROM restore_src.transactions;
            INSERT INTO app_settings SELECT * FROM restore_src.app_settings;
          `);
        })
        .immediate();
    } finally {
      conn.exec("DETACH DATABASE restore_src");
    }

    return getBackupInfo();
  } finally {
    rmSync(temp, { force: true });
  }
}
