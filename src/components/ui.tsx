"use client";
import { useEffect, useState, useRef } from "react";
import { api, notify } from "./api";
import type { Device, NodeHealth } from "@/lib/models";
import { useI18n, type DictKey, type Lang } from "@/lib/i18n";

export function useData<T>(path: string, interval = 0) {
  const [data, set] = useState<T>();
  const [loading, wait] = useState(true);
  const [version, bump] = useState(0);
  useEffect(() => {
    let current = true;
    async function load() {
      wait(true);
      try {
        const result = await api<T>(path);
        if (current) set(result);
      } catch (e) {
        if (current) notify((e as Error).message, true);
      } finally {
        if (current) wait(false);
      }
    }
    if (path) void load();
    const timer = interval && path ? setInterval(load, interval) : undefined;
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [path, version, interval]);
  return [data, () => bump((n) => n + 1), loading] as const;
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button aria-label={t("close")} onClick={close}>
          ×
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Form({
  submit,
  children,
  label,
}: {
  submit: (data: FormData) => Promise<void>;
  children: React.ReactNode;
  label?: string;
}) {
  const { t } = useI18n();
  const [busy, set] = useState(false);
  const [error, fail] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        set(true);
        fail("");
        void submit(data)
          .catch((e) => fail(e.message))
          .finally(() => set(false));
      }}
    >
      {children}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="primary">
        {busy ? t("processing") : (label ?? t("save"))}
      </button>
    </form>
  );
}
const stateKeys: Record<string, DictKey> = {
  unknown: "status_unknown",
  online: "status_online",
  offline: "status_offline",
  warning: "status_warning",
  unused: "status_unused",
  active: "status_active",
  expired: "status_expired",
  revoked: "status_revoked",
};
export function Badge({ status }: { status: string }) {
  const { t } = useI18n();
  const key = stateKeys[status];
  return (
    <span key={status} className={"badge " + status}>
      {key ? t(key) : status}
    </span>
  );
}
export function Metrics({ r }: { r: Device | NodeHealth }) {
  const { t } = useI18n();
  return (
    <>
      <header>
        <div>
          <h3>{r.name}</h3>
          <p>
            {r.location && r.location + " · "}
            {r.isPrimary && t("primary") + " · "}
            {r.adapterType === "mock" ? t("simulation") : <code>{r.host}</code>}
          </p>
        </div>
        <Badge status={r.status} />
      </header>
      {"online" in r && r.online && (
        <div className="metrics">
          {[
            [t("activeUsers"), r.activeUsersCount],
            [t("cpu"), r.cpuLoadPercent, "%"],
            [t("ram"), r.memoryUsedPercent, "%"],
            [t("batteryVoltage"), r.voltage, " V"],
          ].map(([key, n, unit]) => (
            <div key={String(key)}>
              <small>{key}</small>
              <code>
                {n ?? "–"}
                {n != null && unit}
              </code>
              {unit === "%" && typeof n === "number" && (
                <div className="track">
                  <i style={{ width: n + "%" }} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
export function remaining(seconds: number | null, lang: Lang = "en") {
  return seconds === null
    ? "–"
    : Math.max(0, Math.ceil(seconds / 60)) + (lang === "id" ? " menit" : " min");
}
