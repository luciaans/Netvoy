import { cookies } from "next/headers";
import { read } from "./crypto";
import { exists, rows } from "./db";

export const cookie = "netvoy_session";
export type Role = "admin" | "cashier";
export type SessionUser = { id: string; username: string; role: Role };

export async function status() {
  const id = read((await cookies()).get(cookie)?.value);
  const user = id
    ? rows<SessionUser>("SELECT id,username,role FROM admins WHERE id=?", id)[0]
    : undefined;
  return {
    needsSetup: !exists("SELECT 1 FROM admins"),
    authenticated: !!user,
    user,
  };
}
