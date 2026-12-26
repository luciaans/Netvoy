"use client";
import { useState } from "react";
import { api, act, money, notify } from "@/components/api";
import { Form, Modal, useData, Badge, remaining } from "@/components/ui";
import type { Settings, Plan, Device, Voucher } from "@/lib/models";
import Image from "next/image";
import { Copy, Printer, Wifi } from "lucide-react";
import { flushSync } from "react-dom";
import Link from "next/link";
const tabs = {
  "": "Semua",
  unused: "Belum Dipakai",
  active: "Aktif",
  expired: "Habis",
  revoked: "Dicabut",
};
function text(v: Voucher) {
  return [
    v.code,
    v.packageName,
    v.durationMinutes + " menit",
    money(v.priceIdr),
  ].join(" · ");
}
async function copy(items: Voucher[], name: string) {
  const message =
    name +
    "\n" +
    items.map(text).join("\n") +
    "\nMasukkan kode sebagai nama pengguna dan kata sandi hotspot.";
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
      prompt("Salin teks berikut", message);
      return;
    }
  }
  notify("Teks WA disalin");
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
  const [paper, set] = useState("A4");
  return (
    <Modal title="Cetak Voucher" close={close}>
      <div className="actions print-actions">
        <button onClick={() => copy(items, settings.businessName)}>
          <Copy />
          Salin Teks WA
        </button>
        {["58mm", "80mm", "A4"].map((size) => (
          <button
            key={size}
            onClick={() => {
              flushSync(() => set(size));
              window.print();
            }}
          >
            Cetak {size === "A4" ? "Kertas " : "Thermal "}
            {size}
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
              <span>Kode WiFi</span>
              <code
                style={{ "--digits": v.code.length } as React.CSSProperties}
                className={v.code.length > 14 ? "long-code" : undefined}
              >
                {v.code}
              </code>
              <b>
                {v.packageName} · {v.durationMinutes} menit
              </b>
            </div>
            <p>Masukkan kode di atas sebagai nama pengguna dan kata sandi.</p>
            {settings.note && <p>{settings.note}</p>}
            <footer>
              Dicetak melalui <strong className="thermal-brand">Netvoy</strong>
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
      <h1>Voucher</h1>
      <section className="panel generator">
        <header>
          <h2>Buat Voucher</h2>
          {chosen &&
            !!devices?.length &&
            Number.isInteger(count) &&
            count >= 1 &&
            count <= 100 && (
              <span className="total">
                Total{" "}
                <code key={chosen.id + count}>
                  {money(chosen.priceIdr * count)}
                </code>
              </span>
            )}
        </header>
        {!devices?.length || !active?.length ? (
          <p>
            Siapkan <Link href="/routers">perangkat</Link> dan{" "}
            <Link href="/packages">paket aktif</Link> terlebih dahulu.
          </p>
        ) : (
          <Form
            label="Buat Sekarang"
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
                Router
                <select name="routerId" required>
                  {routers}
                </select>
              </label>
              <label>
                Paket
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
                Jumlah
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
                Awalan (opsional)
                <input name="prefix" maxLength={10} placeholder="NV-" />
              </label>
            </div>
          </Form>
        )}
      </section>
      <section className="panel ledger" aria-label="Daftar Voucher">
        <div className="tabs">
          {Object.entries(tabs).map(([key, label]) => (
            <button
              key={key}
              aria-pressed={key === filters.status}
              onClick={() => filter({ ...filters, status: key })}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="fields">
          <input
            aria-label="Cari kode"
            placeholder="Cari kode"
            onChange={(e) => filter({ ...filters, q: e.target.value })}
          />
          <select
            aria-label="Filter router"
            onChange={(e) => filter({ ...filters, routerId: e.target.value })}
          >
            <option value="">Semua router</option>
            {routers}
          </select>
          <select
            aria-label="Filter paket"
            onChange={(e) => filter({ ...filters, packageId: e.target.value })}
          >
            <option value="">Semua paket</option>
            {plans?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        {list?.length === 0 && <p>Tidak ada voucher.</p>}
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
                  ? " · Sisa " + remaining(v.remainingSeconds)
                  : ""}
              </p>
            </div>
            <div className="actions">
              <button
                aria-label="Salin"
                title="Salin"
                onClick={() => copy([v], settings?.businessName ?? "Hotspot")}
              >
                <Copy />
                <span>Salin</span>
              </button>
              <button aria-label="Cetak" title="Cetak" onClick={() => set([v])}>
                <Printer />
                <span>Cetak</span>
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
                  Simulasi Login
                </button>
              )}
              {["unused", "active"].includes(v.status) && (
                <button
                  className="danger"
                  onClick={() =>
                    act(async () => {
                      if (confirm("Cabut " + v.code + "?")) {
                        await api("vouchers/" + v.id + "/revoke", {});
                        reload();
                      }
                    })
                  }
                >
                  Cabut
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
