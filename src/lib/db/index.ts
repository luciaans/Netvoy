import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { schema } from "./schema";
let connection: Database.Database | undefined;
export function dbPath() {
  return process.env.NETVOY_DB_PATH || "./data/netvoy.db";
}
export function closeDb() {
  if (connection) {
    connection.close();
    connection = undefined;
  }
}
export function db() {
  if (!connection) {
    const path = dbPath();
    mkdirSync(dirname(path), { recursive: true });
    const sql = new Database(path);
    sql.exec(
      "PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON;",
    );
    sql.exec(schema);
    const cols = sql
      .prepare<[], { name: string }>("PRAGMA table_info(admins)")
      .all()
      .map((c) => c.name);
    if (!cols.includes("role")) {
      sql.exec(
        "ALTER TABLE admins ADD COLUMN role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'cashier'))",
      );
    }
    connection = sql;
  }
  return connection;
}
export function rows<T>(sql: string, ...args: unknown[]) {
  return db()
    .prepare<unknown[], T>(sql)
    .all(...args);
}
export function run(sql: string, ...args: unknown[]) {
  return db()
    .prepare(sql)
    .run(...args);
}
export function exists(sql: string, ...args: unknown[]) {
  return !!db()
    .prepare(sql)
    .get(...args);
}
export class Failure extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function check(
  value: unknown,
  message = "Data tidak valid",
  status = 400,
): asserts value {
  if (!value) throw new Failure(message, status);
}
export function settings() {
  return Object.fromEntries(
    rows<{ key: string; value: string }>("SELECT * FROM app_settings").map(
      (r) => [r.key, r.value],
    ),
  ) as Record<string, string>;
}
export function setting(key: string, value: string) {
  run("INSERT OR REPLACE INTO app_settings(key,value) VALUES(?,?)", key, value);
}
