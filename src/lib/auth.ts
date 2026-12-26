import { cookies } from "next/headers";
import { read } from "./crypto";
import { exists } from "./db";
export const cookie = "netvoy_session";
export async function status() {
  const id = read((await cookies()).get(cookie)?.value);
  return {
    needsSetup: !exists("SELECT 1 FROM admins"),
    authenticated: !!id && exists("SELECT 1 FROM admins WHERE id=?", id),
  };
}
