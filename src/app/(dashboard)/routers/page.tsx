"use client";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { act, api, notify } from "@/components/api";
import { useData, Metrics, Modal, Form, remaining } from "@/components/ui";
import type { Device, NodeHealth } from "@/lib/models";
import type { ActiveHotspotUser } from "@/lib/adapters/types";
import { useI18n, type Lang } from "@/lib/i18n";

function Editor({
  r,
  close,
  done,
}: {
  r?: Device;
  close: () => void;
  done: () => void;
}) {
  const { t } = useI18n();
  const [real, set] = useState(r?.adapterType === "mikrotik");
  const [tls, secure] = useState(r?.useTls ?? false);
  return (
    <Modal title={r ? t("editDeviceTitle") : t("addDeviceTitle")} close={close}>
      <Form
        submit={async (d) => {
          await api(
            r ? "routers/" + r.id : "routers",
            {
              ...Object.fromEntries(d),
              port: real ? Number(d.get("port")) : 8728,
              isPrimary: d.has("isPrimary"),
              useTls: real && tls,
            },
            r ? "PATCH" : "POST",
          );
          done();
        }}
      >
        <label>
          {t("deviceNameLabel")}
          <input required name="name" defaultValue={r?.name} />
        </label>
        <label>
          {t("locationLabel")}
          <input name="location" defaultValue={r?.location} />
        </label>
        <label>
          {t("routerTypeLabel")}
          <select
            name="adapterType"
            defaultValue={r?.adapterType}
            onChange={(e) => set(e.target.value === "mikrotik")}
          >
            <option value="mock">{t("simMockOption")}</option>
            <option value="mikrotik">MikroTik</option>
          </select>
        </label>
        {real && (
          <>
            <label>
              {t("ipHostLabel")}
              <input name="host" required defaultValue={r?.host} />
            </label>
            <label>
              <input
                type="checkbox"
                checked={tls}
                onChange={(e) => secure(e.target.checked)}
              />{" "}
              {t("useTlsLabel")}
            </label>
            <label>
              {t("portLabel")}
              <input
                type="number"
                key={String(tls)}
                min="1"
                max="65535"
                name="port"
                required
                defaultValue={r?.useTls === tls ? r.port : tls ? 8729 : 8728}
              />
            </label>
            <label>
              {t("usernameLabel")}
              <input name="username" required defaultValue={r?.username} />
            </label>
            <label>
              {t("routerPasswordLabel")}
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                required={r?.adapterType !== "mikrotik"}
                placeholder={r ? t("keepPasswordPlaceholder") : ""}
              />
            </label>
          </>
        )}
        <label>
          <input
            type="checkbox"
            name="isPrimary"
            defaultChecked={r?.isPrimary}
          />{" "}
          {t("primaryRouterLabel")}
        </label>
      </Form>
    </Modal>
  );
}

function Sessions({ r }: { r: Device }) {
  const { lang, t } = useI18n();
  const base = "routers/" + r.id;
  const [sessions, reload] = useData<ActiveHotspotUser[]>(
    base + "/active-users",
    15000,
  );
  return (
    <section>
      <h3>{r.name}</h3>
      {sessions?.length === 0 && <p>{t("noActiveUsers")}</p>}
      {sessions?.map((s) => (
        <article key={s.sessionId}>
          <header>
            <code>{s.username}</code>
            <button
              className="danger"
              onClick={() =>
                act(async () => {
                  if (
                    confirm(
                      `${t("confirmDisconnect")} ${s.username}?` +
                        (r.adapterType === "mock" ? t("simExpireNote") : ""),
                    )
                  ) {
                    await api(base + "/kick", { sessionId: s.sessionId });
                    reload();
                  }
                })
              }
            >
              {t("disconnect")}
            </button>
          </header>
          <code>
            {s.ipAddress} · {s.macAddress}
          </code>
          <p>
            {t("remainingPrefix")}{" "}
            {remaining(s.sessionTimeLeftSeconds, lang as Lang)} ·{" "}
            {t("uploadShort")} {s.bytesIn} B · {t("downloadShort")} {s.bytesOut}{" "}
            B
          </p>
        </article>
      ))}
    </section>
  );
}

export default function Page() {
  const { t } = useI18n();
  const [list, reload] = useData<Device[]>("routers");
  const [edit, set] = useState<Device | null>();
  const [view, show] = useState<Device[]>();
  const [metrics, update] = useState<Record<string, NodeHealth>>({});
  return (
    <>
      <header>
        <h1>{t("navDevices")}</h1>
        <div className="actions">
          {!!list?.length && (
            <button onClick={() => show(list)}>{t("allActiveUsers")}</button>
          )}
          <button className="primary" onClick={() => set(null)}>
            {t("addDeviceBtn")}
          </button>
        </div>
      </header>
      {list?.length === 0 && <p className="panel">{t("noDevicesMsg")}</p>}
      {list?.map((r) => {
        const base = "routers/" + r.id;
        return (
          <article className="panel device" key={r.id}>
            <Metrics r={metrics[r.id] ?? r} />
            <div className="actions">
              <button
                onClick={() =>
                  act(async () => {
                    const res = await api<{
                      message: string;
                      identity: string;
                    }>(base + "/test", {});
                    notify(res.message + " · " + res.identity);
                  })
                }
              >
                {t("testConnection")}
              </button>
              <button
                onClick={() =>
                  act(async () => {
                    const h = await api<NodeHealth>(base + "/health");
                    update((prev) => ({ ...prev, [r.id]: h }));
                  })
                }
              >
                {t("checkHealth")}
              </button>
              <button onClick={() => show([r])}>{t("viewActiveUsers")}</button>
              <button
                title={t("edit")}
                aria-label={t("edit")}
                onClick={() => set(r)}
              >
                <Pencil />
              </button>
              <button
                title={t("delete")}
                aria-label={t("delete")}
                className="danger"
                onClick={() =>
                  act(async () => {
                    if (confirm(`${t("confirmDelete")} ${r.name}?`)) {
                      await api(base, undefined, "DELETE");
                      reload();
                    }
                  })
                }
              >
                <Trash2 />
              </button>
            </div>
          </article>
        );
      })}
      {edit !== undefined && (
        <Editor
          r={edit ?? undefined}
          close={() => set(undefined)}
          done={() => {
            set(undefined);
            update({});
            reload();
          }}
        />
      )}
      {view && (
        <Modal title={t("activeUsersTitle")} close={() => show(undefined)}>
          {view.map((r) => (
            <Sessions key={r.id} r={r} />
          ))}
        </Modal>
      )}
    </>
  );
}
