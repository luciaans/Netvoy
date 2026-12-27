"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Download, HardDriveUpload, Trash2, Wifi } from "lucide-react";
import { Form, useData } from "@/components/ui";
import { act, api, money, notify } from "@/components/api";
import type { BackupInfo, Operator, Plan, Settings } from "@/lib/models";
import { useI18n } from "@/lib/i18n";

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1048576).toFixed(2)} MB`;
}

export default function Page() {
  const { t } = useI18n();
  const [tab, setTab] = useState<
    "general" | "portal" | "backup" | "operators" | "alerts"
  >("general");
  const [authStatus] = useData<{ user?: { id: string; role: string } }>("auth/status");
  const isAdmin = authStatus?.user?.role === "admin";
  const [settings, reload] = useData<Settings>(isAdmin ? "settings" : "");
  const [plans] = useData<Plan[]>(isAdmin ? "packages" : "");
  const [backupInfo, reloadBackup] = useData<BackupInfo>(
    isAdmin ? "backup/info" : "",
  );
  const [operators, reloadOperators] = useData<Operator[]>(
    isAdmin ? "operators" : "",
  );
  useEffect(() => {
    if (authStatus?.user && authStatus.user.role !== "admin") {
      location.replace("/vouchers");
    }
  }, [authStatus]);
  const [sub, setSub] = useState<string>();
  const [contact, setContact] = useState<string>();
  const [pTheme, setPTheme] = useState<"dark" | "light">();
  const [restoring, setRestoring] = useState(false);

  const curSub = sub ?? settings?.portalSubtitle ?? "";
  const curContact = contact ?? settings?.portalContact ?? "";
  const curTheme = pTheme ?? settings?.portalTheme ?? "dark";
  const activePlans = plans?.filter((p) => p.isActive) ?? [];

  async function onRestore(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    if (!(file instanceof File) || !file.size) return;
    if (!confirm(t("restoreConfirm"))) return;
    setRestoring(true);
    try {
      const res = await fetch("/api/backup/restore", {
        method: "POST",
        body: data,
      });
      const json = await res.json();
      if (!json.ok) throw Error(json.error);
      notify(t("restoreSuccess"));
      form.reset();
      reload();
      reloadBackup();
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setRestoring(false);
    }
  }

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
        <button
          type="button"
          aria-pressed={tab === "backup"}
          onClick={() => setTab("backup")}
        >
          {t("settingsTabBackup")}
        </button>
        <button
          type="button"
          aria-pressed={tab === "operators"}
          onClick={() => setTab("operators")}
        >
          {t("settingsTabOperators")}
        </button>
        <button
          type="button"
          aria-pressed={tab === "alerts"}
          onClick={() => setTab("alerts")}
        >
          {t("settingsTabAlerts")}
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
                {curContact && (
                  <small className="portal-foot">{curContact}</small>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === "backup" && (
        <div className="portal-grid">
          <section className="panel">
            <h2>{t("backupTitle")}</h2>
            <p>{t("backupDesc")}</p>
            {backupInfo && (
              <div className="backup-stats">
                <div>
                  <small>{t("backupSizeLabel")}</small>
                  <code>{formatBytes(backupInfo.sizeBytes)}</code>
                </div>
                <div>
                  <small>{t("navDevices")}</small>
                  <code>{backupInfo.counts.routers}</code>
                </div>
                <div>
                  <small>{t("navPackages")}</small>
                  <code>{backupInfo.counts.packages}</code>
                </div>
                <div>
                  <small>{t("navVouchers")}</small>
                  <code>{backupInfo.counts.vouchers}</code>
                </div>
              </div>
            )}
            {backupInfo && (
              <small>
                {t("backupLastLabel")}:{" "}
                {backupInfo.lastBackupAt
                  ? new Date(backupInfo.lastBackupAt).toLocaleString()
                  : t("backupNever")}
              </small>
            )}
            <a
              className="primary"
              download
              href="/api/backup/download"
              onClick={() => setTimeout(reloadBackup, 600)}
            >
              <Download aria-hidden="true" />
              {t("downloadBackupBtn")}
            </a>
          </section>

          <section className="panel backup-restore-box">
            <h2>{t("restoreTitle")}</h2>
            <p>{t("restoreDesc")}</p>
            <form onSubmit={onRestore}>
              <label>
                {t("restoreSelectFile")}
                <input type="file" name="file" accept=".db,application/x-sqlite3" required />
              </label>
              <button type="submit" className="danger" disabled={restoring}>
                <HardDriveUpload aria-hidden="true" />
                {restoring ? t("processing") : t("restoreBtn")}
              </button>
            </form>
            <small>{t("backupKeyNote")}</small>
          </section>
        </div>
      )}

      {tab === "operators" && (
        <div className="portal-grid">
          <section className="panel">
            <h2>{t("addOperatorTitle")}</h2>
            <Form
              label={t("addOperatorBtn")}
              submit={async (d) => {
                await api("operators", Object.fromEntries(d), "POST");
                reloadOperators();
                notify(t("operatorAdded"));
              }}
            >
              <label>
                {t("usernameLabel")}
                <input
                  name="username"
                  required
                  maxLength={100}
                  placeholder="kasir1"
                />
              </label>
              <label>
                {t("passwordLabel")}
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  maxLength={256}
                  autoComplete="new-password"
                  placeholder={t("minChars")}
                />
              </label>
              <label>
                {t("operatorRoleLabel")}
                <select name="role" defaultValue="cashier">
                  <option value="cashier">{t("roleCashier")}</option>
                  <option value="admin">{t("roleAdmin")}</option>
                </select>
              </label>
            </Form>
          </section>

          <section className="panel ledger">
            <h2>{t("operatorsListTitle")}</h2>
            {operators?.map((op) => {
              const isSelf = op.id === authStatus?.user?.id;
              return (
                <article key={op.id}>
                  <div>
                    <header>
                      <code>{op.username}</code>
                      <span
                        className={
                          op.role === "admin" ? "badge active" : "badge"
                        }
                      >
                        {op.role === "admin" ? "Admin" : t("roleCashierShort")}
                      </span>
                      {isSelf && <small>{t("youBadge")}</small>}
                    </header>
                  </div>
                  {!isSelf && (
                    <div className="actions">
                      <button
                        type="button"
                        className="danger"
                        title={t("delete")}
                        aria-label={t("delete")}
                        onClick={() =>
                          act(async () => {
                            if (
                              confirm(
                                `${t("confirmDeleteOperator")} ${op.username}?`,
                              )
                            ) {
                              await api(
                                "operators/" + op.id,
                                undefined,
                                "DELETE",
                              );
                              reloadOperators();
                            }
                          })
                        }
                      >
                        <Trash2 />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        </div>
      )}
      {settings && tab === "alerts" && (
        <section className="panel max-w-xl">
          <Form
            submit={async (d) => {
              await api(
                "settings",
                {
                  voltageThreshold: d.get("voltageThreshold"),
                  alertsEnabled: d.has("alertsEnabled") ? "1" : "0",
                  telegramChatId: d.get("telegramChatId"),
                  telegramBotToken: d.get("telegramBotToken"),
                },
                "PATCH",
              );
              reload();
              notify(t("settingsSaved"));
            }}
          >
            <label>
              {t("voltageThresholdLabel")}
              <input
                name="voltageThreshold"
                type="number"
                step="0.1"
                min="5"
                max="60"
                required
                defaultValue={settings.voltageThreshold ?? "11.5"}
              />
              <small>{t("voltageThresholdHint")}</small>
            </label>
            <label>
              <input
                type="checkbox"
                name="alertsEnabled"
                defaultChecked={settings.alertsEnabled === "1"}
              />{" "}
              {t("enableTelegramLabel")}
            </label>
            <label>
              {t("telegramTokenLabel")}
              <input
                name="telegramBotToken"
                type="password"
                autoComplete="off"
                placeholder={
                  settings.telegramConfigured
                    ? t("telegramTokenKeep")
                    : "123456:ABC-DEF..."
                }
              />
            </label>
            <label>
              {t("telegramChatIdLabel")}
              <input
                name="telegramChatId"
                defaultValue={settings.telegramChatId ?? ""}
                placeholder="-100123456789"
              />
            </label>
          </Form>
          <button
            type="button"
            onClick={() =>
              act(async () => {
                await api("alerts/test", {});
                notify(t("testAlertSent"));
              })
            }
          >
            {t("sendTestAlertBtn")}
          </button>
        </section>
      )}
    </>
  );
}
