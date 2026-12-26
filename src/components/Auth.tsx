"use client";
import { useState } from "react";
import DotField from "./DotField";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { api } from "./api";
import Image from "next/image";
export default function Auth({ setup = false }: { setup?: boolean }) {
  const [error, set] = useState("");
  const [show, toggle] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <main className="auth">
      <DotField />
      <form
        className="panel"
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          set("");
          setBusy(true);
          try {
            await api(
              "auth/" + (setup ? "setup" : "login"),
              Object.fromEntries(data),
            );
            location.replace("/");
          } catch (e) {
            set((e as Error).message);
            setBusy(false);
          }
        }}
      >
        <div className="auth-mark">
          <Image
            className="brand"
            src="/icons/orbit.png"
            alt="Netvoy"
            width={28}
            height={28}
            unoptimized
            loading="eager"
          />
        </div>
        <h1>{setup ? "Setup Awal" : "Masuk ke Netvoy"}</h1>
        <p>
          {setup
            ? "Buat akun admin pertama untuk hotspot Anda."
            : "Gunakan akun admin hotspot Anda."}
        </p>
        {setup && (
          <label>
            Nama usaha / hotspot
            <input
              required
              name="businessName"
              placeholder="Contoh: WiFi Desa Makmur"
              maxLength={100}
            />
          </label>
        )}
        <label>
          Nama pengguna
          <input
            name="username"
            placeholder="admin"
            autoComplete="username"
            required
            maxLength={100}
          />
        </label>
        <div className="password">
          <label htmlFor="password">Kata sandi</label>
          <div className="password-wrap">
            <input
              id="password"
              required
              type={show ? "text" : "password"}
              name="password"
              placeholder="Masukkan kata sandi"
              minLength={8}
              maxLength={256}
              autoComplete={setup ? "new-password" : "current-password"}
            />
            <button
              type="button"
              aria-label={
                show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
              }
              onClick={() => toggle(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {setup && <small>Minimal 8 karakter</small>}
        </div>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">
          {busy ? "Memproses…" : setup ? "Buat Akun Admin" : "Masuk"}
          <ArrowRight aria-hidden="true" />
        </button>
        <hr className="auth-divider" />
        <p className="auth-foot">
          Berjalan 100% lokal di jaringan Anda · Kredensial router terenkripsi
          AES-256
        </p>
      </form>
    </main>
  );
}
