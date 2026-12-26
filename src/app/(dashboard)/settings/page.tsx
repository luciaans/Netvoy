"use client";
import { useState } from "react";
import { Download, Wifi } from "lucide-react";
import { Form, useData } from "@/components/ui";
import { api, money, notify } from "@/components/api";
import type { Plan, Settings } from "@/lib/models";
import { useI18n } from "@/lib/i18n";

export default function Page() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"general" | "portal">("general");
  const [settings, reload] = useData<Settings>("settings");
  const [plans] = useData<Plan[]>("packages");
  const [sub, setSub] = useState<string>();
  const [contact, setContact] = useState<string>();
  const [pTheme, setPTheme] = useState<"dark" | "light">();

  const curSub = sub ?? settings?.portalSubtitle ?? "";
  const curContact = contact ?? settings?.portalContact ?? "";
  const curTheme = pTheme ?? settings?.portalTheme ?? "dark";
  const activePlans = plans?.filter((p) => p.isActive) ?? [];

  return (
    <>
      <h1>{t("navSettings")}</h1>
      <div className="tabs">
        <button
          type="button"
          aria-pressed={tab === "general"}
          onClick={() => setTab("general")}
        >
          {t("settingsTabGeneral")}
        </button>
        <button
          type="button"
          aria-pressed={tab === "portal"}
          onClick={() => setTab("portal")}
        >
          {t("settingsTabPortal")}
        </button>
      </div>

      {settings && tab === "general" && (
        <section className="panel max-w-xl">
          <Form
            submit={async (d) => {
              await api("settings", Object.fromEntries(d), "PATCH");
              reload();
              notify(t("settingsSaved"));
            }}
          >
            <label>
              {t("businessNameLabel")}
              <input
                name="businessName"
                required
                maxLength={100}
                defaultValue={settings.businessName}
              />
            </label>
            <label>
              {t("receiptNoteLabel")}
              <input name="note" maxLength={100} defaultValue={settings.note} />
            </label>
          </Form>
        </section>
      )}

      {settings && tab === "portal" && (
        <div className="portal-grid">
          <section className="panel">
            <Form
              submit={async () => {
                await api(
                  "settings",
                  {
                    portalSubtitle: curSub,
                    portalContact: curContact,
                    portalTheme: curTheme,
                  },
                  "PATCH",
                );
                reload();
                notify(t("settingsSaved"));
              }}
            >
              <label>
                {t("portalSubtitleLabel")}
                <input
                  value={curSub}
                  maxLength={140}
                  placeholder={t("portalSubtitlePlaceholder")}
                  onChange={(e) => setSub(e.target.value)}
                />
              </label>
              <label>
                {t("portalContactLabel")}
                <input
                  value={curContact}
                  maxLength={140}
                  placeholder={t("portalContactPlaceholder")}
                  onChange={(e) => setContact(e.target.value)}
                />
              </label>
              <label>
                {t("portalThemeLabel")}
                <select
                  value={curTheme}
                  onChange={(e) =>
                    setPTheme(e.target.value as "dark" | "light")
                  }
                >
                  <option value="dark">{t("portalThemeDark")}</option>
                  <option value="light">{t("portalThemeLight")}</option>
                </select>
              </label>
            </Form>
            <a
              className="primary"
              download="login.html"
              href="/api/portal/download"
            >
              <Download aria-hidden="true" />
              {t("downloadPortalBtn")}
            </a>
            <div className="portal-steps">
              <h3>{t("portalGuideTitle")}</h3>
              <ol>
                <li>{t("portalStep1")}</li>
                <li>{t("portalStep2")}</li>
                <li>{t("portalStep3")}</li>
              </ol>
            </div>
          </section>

          <section className="panel">
            <h2>{t("portalPreviewTitle")}</h2>
            <div className={`portal-phone is-${curTheme}`}>
              <div className="portal-card">
                <div className="portal-mark" aria-hidden="true">
                  <Wifi />
                </div>
                <h3>{settings.businessName}</h3>
                <p>{curSub || t("portalSubtitlePlaceholder")}</p>
                <div className="portal-input">NV-XXXXXX</div>
                <div className="portal-btn">{t("portalConnectBtn")}</div>
                {activePlans.length > 0 && (
                  <div className="portal-plans">
                    <small>{t("portalAvailablePlans")}</small>
                    {activePlans.slice(0, 4).map((p) => (
                      <div key={p.id} className="portal-plan-row">
                        <span>
                          <b>{p.name}</b> ({p.durationMinutes} {t("minUnit")})
                        </span>
                        <code>{money(p.priceIdr)}</code>
                      </div>
                    ))}
                  </div>
                )}
                {curContact && <small className="portal-foot">{curContact}</small>}
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
