"use client";
import { useState } from "react";
import DotField from "./DotField";
import LangSwitch from "./LangSwitch";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { api } from "./api";
import Image from "next/image";
import { useI18n } from "@/lib/i18n";

export default function Auth({ setup = false }: { setup?: boolean }) {
  const { t } = useI18n();
  const [error, set] = useState("");
  const [show, toggle] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <main className="auth">
      <DotField />
      <LangSwitch className="auth-lang" compact />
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
        <h1>{setup ? t("setupTitle") : t("loginTitle")}</h1>
        <p>{setup ? t("setupSub") : t("loginSub")}</p>
        {setup && (
          <label>
            {t("businessNameLabel")}
            <input
              required
              name="businessName"
              placeholder={t("businessNamePlaceholder")}
              maxLength={100}
            />
          </label>
        )}
        <label>
          {t("usernameLabel")}
          <input
            name="username"
            placeholder={t("usernamePlaceholder")}
            autoComplete="username"
            required
            maxLength={100}
          />
        </label>
        <div className="password">
          <label htmlFor="password">{t("passwordLabel")}</label>
          <div className="password-wrap">
            <input
              id="password"
              required
              type={show ? "text" : "password"}
              name="password"
              placeholder={t("passwordPlaceholder")}
              minLength={8}
              maxLength={256}
              autoComplete={setup ? "new-password" : "current-password"}
            />
            <button
              type="button"
              aria-label={show ? t("hidePassword") : t("showPassword")}
              onClick={() => toggle(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {setup && <small>{t("minChars")}</small>}
        </div>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">
          {busy
            ? t("processing")
            : setup
              ? t("createAdminBtn")
              : t("loginBtn")}
          <ArrowRight aria-hidden="true" />
        </button>
        <hr className="auth-divider" />
        <p className="auth-foot">{t("authFoot")}</p>
      </form>
    </main>
  );
}
