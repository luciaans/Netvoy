"use client";
import { useState } from "react";
import { Form, Modal, useData } from "@/components/ui";
import { api, act, money } from "@/components/api";
import type { Plan } from "@/lib/models";
export default function Page() {
  const [list, reload] = useData<Plan[]>("packages");
  const [p, set] = useState<Plan | null>();
  return (
    <>
      <header>
        <h1>Paket</h1>
        <button className="primary" onClick={() => set(null)}>
          + Tambah Paket
        </button>
      </header>
      {list?.length === 0 && <p className="panel">Belum ada paket internet.</p>}
      <div className="cards">
        {list?.map((item) => (
          <article className="panel" key={item.id}>
            <header>
              <h2>{item.name}</h2>
              <code>{money(item.priceIdr)}</code>
            </header>
            <p>
              {item.durationMinutes} menit ·{" "}
              {item.quotaMb ? item.quotaMb + " MB" : "Tanpa kuota"}
            </p>
            <p>
              Unggah / unduh{" "}
              <code>
                {item.rateLimitUp}/{item.rateLimitDown}
              </code>
            </p>
            <header>
              <span className={item.isActive ? "badge active" : "badge"}>
                {item.isActive ? "Aktif" : "Nonaktif"}
              </span>
              <div className="actions">
                <button onClick={() => set(item)}>Edit</button>
                <button
                  className="danger"
                  onClick={() =>
                    act(async () => {
                      if (confirm("Hapus " + item.name + "?")) {
                        await api("packages/" + item.id, undefined, "DELETE");
                        reload();
                      }
                    })
                  }
                >
                  Hapus
                </button>
              </div>
            </header>
          </article>
        ))}
      </div>
      {p !== undefined && (
        <Modal
          title={p ? "Edit Paket" : "Tambah Paket"}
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
              Nama paket
              <input required name="name" defaultValue={p?.name} />
            </label>
            <label>
              Durasi (menit)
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
                Unggah
                <input
                  required
                  name="rateLimitUp"
                  defaultValue={p?.rateLimitUp ?? "2M"}
                />
              </label>
              <label>
                Unduh
                <input
                  required
                  name="rateLimitDown"
                  defaultValue={p?.rateLimitDown ?? "5M"}
                />
              </label>
            </div>
            <label>
              Kuota (MB)
              <input
                name="quotaMb"
                type="number"
                min={1}
                placeholder="Tanpa batas"
                defaultValue={p?.quotaMb ?? ""}
              />
            </label>
            <label>
              Harga (Rp)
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
              Aktif
            </label>
          </Form>
        </Modal>
      )}
    </>
  );
}
