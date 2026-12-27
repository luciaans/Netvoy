import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { cookie, status } from "@/lib/auth";
import { hash, verify, issue, lifetime } from "@/lib/crypto";
import { db, rows, run, check, setting, Failure } from "@/lib/db";
import { operations } from "@/lib/operations";
import { field } from "@/lib/input";
import { restoreBackupBuffer } from "@/lib/backup";

async function handle(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const ok = (data: unknown) =>
    NextResponse.json(
      { ok: true, data },
      { headers: { "Cache-Control": "no-store" } },
    );
  try {
    const path = (await params).path,
      route = req.method + " " + path.join("/");
    const session = await status();
    if (route === "GET auth/status") return ok(session);
    if (!["POST auth/setup", "POST auth/login"].includes(route))
      check(session.authenticated, "Silakan masuk kembali", 401);
    const origin = req.headers.get("origin");
    if (req.method !== "GET" && origin)
      check(
        new URL(origin).host === req.headers.get("host"),
        "Asal permintaan ditolak",
        403,
      );
    if (route === "POST backup/restore") {
      check(session.user?.role === "admin", "Hanya admin", 403);
      const ct = req.headers.get("content-type") || "";
      let bytes: Buffer;
      if (ct.includes("multipart/form-data")) {
        const form = await req.formData();
        const file = form.get("file");
        check(file instanceof File, "Pilih file database (.db)");
        bytes = Buffer.from(await file.arrayBuffer());
      } else {
        bytes = Buffer.from(await req.arrayBuffer());
      }
      return ok(restoreBackupBuffer(bytes));
    }
    const raw = req.method === "GET" ? "" : await req.text();
    check(raw.length < 16384);
    let body;
    try {
      body = JSON.parse(raw || "{}");
    } catch {
      throw new Failure("JSON tidak valid");
    }
    check(body && typeof body === "object" && !Array.isArray(body));
    function login(id: string) {
      const res = ok({ authenticated: !!id });
      res.cookies.set(cookie, id ? issue(id) : "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure:
          req.nextUrl.protocol === "https:" ||
          req.headers.get("x-forwarded-proto") === "https",
        maxAge: id ? lifetime : 0,
      });
      return res;
    }
    if (route === "POST auth/logout") return login("");
    if (route === "POST auth/setup" || route === "POST auth/login") {
      const username = field(body.username),
        password = field(body.password, true);
      if (route === "POST auth/setup") {
        const name = field(body.businessName);
        check(password.length >= 8, "Kata sandi minimal 8 karakter");
        const id = randomUUID(),
          response = login(id);
        db()
          .transaction(() => {
            check(
              !rows("SELECT 1 FROM admins").length,
              "Setup sudah selesai",
              409,
            );
            run(
              "INSERT INTO admins(id,username,password_hash,role) VALUES(?,?,?,?)",
              id,
              username,
              hash(password),
              "admin",
            );
            setting("businessName", name);
          })
          .immediate();
        return response;
      }
      const [admin] = rows<{ id: string; password_hash: string }>(
        "SELECT * FROM admins WHERE username=?",
        username,
      );
      check(
        admin && verify(password, admin.password_hash),
        "Nama pengguna atau kata sandi salah",
        401,
      );
      return login(admin.id);
    }
    const result = await operations(
      req.method,
      path,
      body,
      req.nextUrl.searchParams,
      session.user!,
    );
    return result instanceof Response ? result : ok(result);
  } catch (e) {
    const known = e instanceof Failure;
    if (!known) console.error(e);
    return NextResponse.json(
      {
        ok: false,
        error: known
          ? e.message
          : "Operasi gagal. Periksa database dan kunci lokal.",
      },
      { status: known ? e.status : 500 },
    );
  }
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
