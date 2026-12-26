"use client";
import { useState } from "react";
import { api, act, money, notify } from "@/components/api";
import { Form, Modal, useData, Badge, remaining } from "@/components/ui";
import type { Settings, Plan, Device, Voucher } from "@/lib/models";
import Image from "next/image";
import { Copy, Printer, Wifi } from "lucide-react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useI18n, type DictKey, type Lang } from "@/lib/i18n";

const tabKeys: [string, DictKey][] = [
  ["", "tabAll"],
  ["unused", "tabUnused"],
  ["active", "tabActive"],
  ["expired", "tabExpired"],
  ["revoked", "tabRevoked"],
];

function formatVoucherLine(v: Voucher, minUnit: string) {
  return [
    v.code,
    v.packageName,
    v.durationMinutes + " " + minUnit,
    money(v.priceIdr),
  ].join(" · ");
}

async function copyWa(
  items: Voucher[],
  name: string,
  minUnit: string,
  hint: string,
  copiedMsg: string,
) {
  const message =
    name +
    "\n" +
    items.map((v) => formatVoucherLine(v, minUnit)).join("\n") +
    "\n" +
    hint;
  try {
    await navigator.clipboard.writeText(message);
  } catch {
    const field = document.createElement("textarea");
    field.value = message;
    (document.querySelector("dialog[open]") || document.body).append(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    if (!copied) {
      prompt("Copy text", message);
      return;
    }
  }
  notify(copiedMsg);
}

function Result({
  items,
  settings,
  close,
}: {
  items: Voucher[];
  settings: Settings;
  close: () => void;
}) {
  const { t } = useI18n();
  const [paper, set] = useState("A4");
  return (
    <Modal title={t("printVouchersTitle")} close={close}>
      <div className="actions print-actions">
        <button
          onClick={() =>
            copyWa(
              items,
              settings.businessName,
              t("minUnit"),
              t("waLoginHint"),
              t("waCopied"),
            )
          }
        >
          <Copy />
          {t("copyWaText")}
        </button>
        {["58mm", "80mm", "A4"].map((size) => (
          <button
            key={size}
            onClick={() => {
              flushSync(() => set(size));
              window.print();
            }}
          >
            {size === "A4" ? t("printPaperA4") : `${t("printThermal")} ${size}`}
          </button>
        ))}
      </div>
      <style>
        {"@page { size: " +
          (paper === "A4" ? "A4" : "auto") +
          "; margin: " +
          (paper === "A4" ? "10mm" : "0") +
          "; }"}
      </style>
      <div className="sheet" data-paper={paper}>
        {items.map((v) => (
          <section key={v.id}>
            <div className="ticket-head">
              <b>
                <Wifi aria-hidden="true" />
                {settings.businessName}
              </b>
              <strong>{money(v.priceIdr)}</strong>
            </div>
            <div className="ticket-code">
              <span>{t("wifiCode")}</span>
              <code
                style={{ "--digits": v.code.length } as React.CSSProperties}
                className={v.code.length > 14 ? "long-code" : undefined}
              >
                {v.code}
              </code>
              <b>
                {v.packageName} · {v.durationMinutes} {t("minUnit")}
              </b>
            </div>
            <p>{t("ticketHint")}</p>
            {settings.note && <p>{settings.note}</p>}
            <footer>
              {t("printedVia")} <strong className="thermal-brand">Netvoy</strong>
              <Image
                src="/icons/netvoy.png"
                width={76}
                height={19}
                alt="Netvoy"
                unoptimized
                loading="eager"
              />
            </footer>
          </section>
        ))}
      </div>
    </Modal>
  );
}

export default function Page() {
  const { lang, t } = useI18n();
  const [devices] = useData<Device[]>("routers"),
    [plans] = useData<Plan[]>("packages"),
    [settings] = useData<Settings>("settings");
  const [count, setCount] = useState(1);
  const [plan, selectPlan] = useState("");
  const [items, set] = useState<Voucher[]>();
  const [filters, filter] = useState({
    status: "",
    q: "",
    packageId: "",
    routerId: "",
  });
  const [list, reload] = useData<Voucher[]>(
    "vouchers?" + new URLSearchParams(filters),
    15000,
  );
  const active = plans?.filter((p) => p.isActive);
  const chosen = active?.find((p) => p.id === plan) ?? active?.[0];
  const routers = devices?.map((r) => (
    <option key={r.id} value={r.id}>
      {r.name}
    </option>
  ));
  return (
    <>
      <h1>{t("navVouchers")}</h1>
      <section className="panel generator">
        <header>
          <h2>{t("createVoucher")}</h2>
          {chosen &&
            !!devices?.length &&
            Number.isInteger(count) &&
            count >= 1 &&
            count <= 100 && (
              <span className="total">
                {t("totalLabel")}{" "}
                <code key={chosen.id + count}>
                  {money(chosen.priceIdr * count)}
                </code>
              </span>
            )}
        </header>
        {!devices?.length || !active?.length ? (
          <p>
            {t("prepareFirstPrefix")}{" "}
            <Link href="/routers">{t("deviceLink")}</Link>{" "}
            {t("prepareFirstMid")}{" "}
            <Link href="/packages">{t("activePackageLink")}</Link>{" "}
            {t("prepareFirstSuffix")}
          </p>
        ) : (
          <Form
            label={t("createNow")}
            submit={async (d) => {
              set(
                await api<Voucher[]>("vouchers/generate", {
                  ...Object.fromEntries(d),
                  count: Number(d.get("count")),
                }),
              );
              reload();
            }}
          >
            <div className="fields">
              <label>
                {t("routerLabel")}
                <select name="routerId" required>
                  {routers}
                </select>
              </label>
              <label>
                {t("packageLabel")}
                <select
                  name="packageId"
                  required
                  onChange={(e) => selectPlan(e.target.value)}
                >
                  {active.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {money(p.priceIdr)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("countLabel")}
                <input
                  name="count"
                  onChange={(e) => setCount(e.target.valueAsNumber)}
                  type="number"
                  list="counts"
                  required
                  min={1}
                  max={100}
                  defaultValue={1}
                />
                <datalist id="counts">
                  {[1, 5, 10, 20].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </datalist>
              </label>
              <label>
                {t("prefixLabel")}
                <input name="prefix" maxLength={10} placeholder="NV-" />
              </label>
            </div>
          </Form>
        )}
      </section>
      <section className="panel ledger" aria-label={t("navVouchers")}>
        <div className="tabs">
          {tabKeys.map(([key, dictKey]) => (
            <button
              key={key}
              aria-pressed={key === filters.status}
              onClick={() => filter({ ...filters, status: key })}
            >
              {t(dictKey)}
            </button>
          ))}
        </div>
        <div className="fields">
          <input
            aria-label={t("searchCodePlaceholder")}
            placeholder={t("searchCodePlaceholder")}
            onChange={(e) => filter({ ...filters, q: e.target.value })}
          />
          <select
            aria-label={t("allRouters")}
            onChange={(e) => filter({ ...filters, routerId: e.target.value })}
          >
            <option value="">{t("allRouters")}</option>
            {routers}
          </select>
          <select
            aria-label={t("allPackages")}
            onChange={(e) => filter({ ...filters, packageId: e.target.value })}
          >
            <option value="">{t("allPackages")}</option>
            {plans?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        {list?.length === 0 && <p>{t("noVouchers")}</p>}
        {list?.map((v) => (
          <article key={v.id}>
            <div>
              <header>
                <code>{v.code}</code>
                <Badge status={v.status} />
              </header>
              <p>
                {v.routerName} · {v.packageName} ·{" "}
                <code>{money(v.priceIdr)}</code>
                {v.status === "active" && v.remainingSeconds !== null
                  ? ` · ${t("remainingPrefix")} ${remaining(v.remainingSeconds, lang as Lang)}`
                  : ""}
              </p>
            </div>
            <div className="actions">
              <button
                aria-label={t("copy")}
                title={t("copy")}
                onClick={() =>
                  copyWa(
                    [v],
                    settings?.businessName ?? "Hotspot",
                    t("minUnit"),
                    t("waLoginHint"),
                    t("waCopied"),
                  )
                }
              >
                <Copy />
                <span>{t("copy")}</span>
              </button>
              <button
                aria-label={t("print")}
                title={t("print")}
                onClick={() => set([v])}
              >
                <Printer />
                <span>{t("print")}</span>
              </button>
              {v.adapterType === "mock" && v.status === "unused" && (
                <button
                  onClick={() =>
                    act(async () => {
                      await api("vouchers/simulate-login", { code: v.code });
                      reload();
                    })
                  }
                >
                  {t("simulateLogin")}
                </button>
              )}
              {["unused", "active"].includes(v.status) && (
                <button
                  className="danger"
                  onClick={() =>
                    act(async () => {
                      if (confirm(`${t("confirmRevoke")} ${v.code}?`)) {
                        await api("vouchers/" + v.id + "/revoke", {});
                        reload();
                      }
                    })
                  }
                >
                  {t("revoke")}
                </button>
              )}
            </div>
          </article>
        ))}
      </section>
      {items && settings && (
        <Result
          items={items}
          settings={settings}
          close={() => set(undefined)}
        />
      )}
    </>
  );
}
