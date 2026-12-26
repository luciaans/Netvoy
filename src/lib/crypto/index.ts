import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHmac,
  createCipheriv,
  createDecipheriv,
  createHash,
} from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
let master: Buffer;
function key() {
  if (master) return master;
  const secret = process.env.NETVOY_MASTER_KEY;
  if (secret) return (master = createHash("sha256").update(secret).digest());
  mkdirSync("data", { recursive: true });
  const path = "data/.master.key";
  try {
    writeFileSync(path, randomBytes(32), { flag: "wx", mode: 0o600 });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  const bytes = readFileSync(path);
  if (bytes.length !== 32) throw Error("Master key rusak");
  return (master = bytes);
}
export function encrypt(password: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(password, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}
export function decrypt(value: string) {
  const data = Buffer.from(value, "base64"),
    cipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([
    cipher.update(data.subarray(28)),
    cipher.final(),
  ]).toString();
}
export function hash(password: string) {
  const salt = randomBytes(16);
  return Buffer.concat([salt, scryptSync(password, salt, 64)]).toString(
    "base64",
  );
}
export function verify(password: string, value: string) {
  const data = Buffer.from(value, "base64");
  return timingSafeEqual(
    data.subarray(16),
    scryptSync(password, data.subarray(0, 16), 64),
  );
}
function sign(body: string) {
  return createHmac("sha256", key()).update(body).digest("base64url");
}
export const lifetime = 43200;
export function issue(id: string) {
  const body = id + "." + (Date.now() + lifetime * 1000);
  return body + "." + sign(body);
}
export function read(token = "") {
  const [id, end, mac, extra] = token.split(".");
  if (
    extra !== undefined ||
    !mac ||
    Number(end) <= Date.now() ||
    !/^\d+$/.test(end)
  )
    return;
  const expected = Buffer.from(sign(id + "." + end)),
    actual = Buffer.from(mac);
  if (expected.length === actual.length && timingSafeEqual(expected, actual))
    return id;
}
