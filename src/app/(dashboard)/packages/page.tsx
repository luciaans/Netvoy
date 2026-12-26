"use client";
import { useState } from "react";
import { Form, Modal, useData } from "@/components/ui";
import { api, act, money } from "@/components/api";
import type { Plan } from "@/lib/models";
import { useI18n } from "@/lib/i18n";

export default function Page() {
  const { t } = useI18n();
  const [list, reload] = useData<Plan[]>("packages");
  const [p, set] = useState<Plan | null>();
  return (
    <>
      <header>
        <h1>{t("navPackages")}</h1>
        <button className="primary" onClick={() => set(null)}>
          {t("addPackageBtn")}
        </button>
      </header>
      {list?.length === 0 && <p className="panel">{t("noPackages")}</p>}
      <div className="cards">
        {list?.map((item) => (
          <article className="panel" key={item.id}>
            <header>
              <h2>{item.name}</h2>
              <code>{money(item.priceIdr)}</code>
            </header>
            <p>
              {item.durationMinutes} {t("minUnit")} ·{" "}
              {item.quotaMb ? item.quotaMb + " MB" : t("noQuota")}
            </p>
            <p>
              {t("upDownLabel")}{" "}
              <code>
                {item.rateLimitUp}/{item.rateLimitDown}
              </code>
            </p>
            <header>
              <span className={item.isActive ? "badge active" : "badge"}>
                {item.isActive ? t("activeBadge") : t("inactiveBadge")}
              </span>
              <div className="actions">
                <button onClick={() => set(item)}>{t("edit")}</button>
                <button
                  className="danger"
                  onClick={() =>
                    act(async () => {
                      if (confirm(`${t("confirmDelete")} ${item.name}?`)) {
                        await api("packages/" + item.id, undefined, "DELETE");
                        reload();
                      }
                    })
                  }
                >
                  {t("delete")}
                </button>
              </div>
            </header>
          </article>
        ))}
      </div>
      {p !== undefined && (
        <Modal
          title={p ? t("editPackageTitle") : t("addPackageTitle")}
          close={() => set(undefined)}
        >
          <Form
            submit={async (d) => {
              await api(
                p ? "packages/" + p.id : "packages",
                {
                  ...Object.fromEntries(d),
                  durationMinutes: Number(d.get("durationMinutes")),
                  priceIdr: Number(d.get("priceIdr")),
                  quotaMb: Number(d.get("quotaMb") || 0) || null,
                  isActive: d.has("isActive"),
                },
                p ? "PATCH" : "POST",
              );
              set(undefined);
              reload();
            }}
          >
            <label>
              {t("packageNameLabel")}
              <input required name="name" defaultValue={p?.name} />
            </label>
            <label>
              {t("durationLabel")}
              <input
                required
                name="durationMinutes"
                type="number"
                min={1}
                defaultValue={p?.durationMinutes ?? 60}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label>
                {t("uploadLabel")}
                <input
                  required
                  name="rateLimitUp"
                  defaultValue={p?.rateLimitUp ?? "2M"}
                />
              </label>
              <label>
                {t("downloadLabel")}
                <input
                  required
                  name="rateLimitDown"
                  defaultValue={p?.rateLimitDown ?? "5M"}
                />
              </label>
            </div>
            <label>
              {t("quotaLabel")}
              <input
                name="quotaMb"
                type="number"
                min={1}
                placeholder={t("unlimitedPlaceholder")}
                defaultValue={p?.quotaMb ?? ""}
              />
            </label>
            <label>
              {t("priceLabel")}
              <input
                required
                name="priceIdr"
                type="number"
                min={0}
                defaultValue={p?.priceIdr}
              />
            </label>
            <label>
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={p?.isActive ?? true}
              />{" "}
              {t("activeBadge")}
            </label>
          </Form>
        </Modal>
      )}
    </>
  );
}
