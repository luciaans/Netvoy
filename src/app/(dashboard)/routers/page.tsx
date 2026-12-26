"use client";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { act, api, notify } from "@/components/api";
import { useData, Metrics, Modal, Form, remaining } from "@/components/ui";
import type { Device, NodeHealth } from "@/lib/models";
import type { ActiveHotspotUser } from "@/lib/adapters/types";
function Editor({
  r,
  close,
  done,
}: {
  r?: Device;
  close: () => void;
  done: () => void;
}) {
  const [real, set] = useState(r?.adapterType === "mikrotik");
  const [tls, secure] = useState(r?.useTls ?? false);
  return (
    <Modal title={r ? "Edit Perangkat" : "Tambah Perangkat"} close={close}>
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
          Nama perangkat
          <input required name="name" defaultValue={r?.name} />
        </label>
        <label>
          Lokasi
          <input name="location" defaultValue={r?.location} />
        </label>
        <label>
          Tipe router
          <select
            name="adapterType"
            defaultValue={r?.adapterType}
            onChange={(e) => set(e.target.value === "mikrotik")}
          >
            <option value="mock">Simulasi (Mock)</option>
            <option value="mikrotik">MikroTik</option>
          </select>
        </label>
        {real && (
          <>
            <label>
              Alamat IP / host
              <input name="host" required defaultValue={r?.host} />
            </label>
            <label>
              <input
                type="checkbox"
                checked={tls}
                onChange={(e) => secure(e.target.checked)}
              />{" "}
              Gunakan TLS
            </label>
            <label>
              Port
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
              Nama pengguna
              <input name="username" required defaultValue={r?.username} />
            </label>
            <label>
              Kata sandi router
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                required={r?.adapterType !== "mikrotik"}
                placeholder={r ? "Kosongkan jika tetap" : ""}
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
          Router pusat
        </label>
      </Form>
    </Modal>
  );
}
function Sessions({ r }: { r: Device }) {
  const base = "routers/" + r.id;
  const [sessions, reload] = useData<ActiveHotspotUser[]>(
    base + "/active-users",
    15000,
  );
  return (
    <section>
      <h3>{r.name}</h3>
      {sessions?.length === 0 && <p>Tidak ada user aktif.</p>}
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
                      "Putus koneksi " +
                        s.username +
                        "?" +
                        (r.adapterType === "mock"
                          ? " Voucher simulasi akan habis."
                          : ""),
                    )
                  ) {
                    await api(base + "/kick", { sessionId: s.sessionId });
                    reload();
                  }
                })
              }
            >
              Putus
            </button>
          </header>
          <code>
            {s.ipAddress} · {s.macAddress}
          </code>
          <p>
            Sisa {remaining(s.sessionTimeLeftSeconds)} · Unggah {s.bytesIn} B ·
            Unduh {s.bytesOut} B
          </p>
        </article>
      ))}
    </section>
  );
}
export default function Page() {
  const [list, reload] = useData<Device[]>("routers");
  const [edit, set] = useState<Device | null>();
  const [view, show] = useState<Device[]>();
  const [metrics, update] = useState<Record<string, NodeHealth>>({});
  return (
    <>
      <header>
        <h1>Perangkat</h1>
        <div className="actions">
          {!!list?.length && (
            <button onClick={() => show(list)}>Semua User Aktif</button>
          )}
          <button className="primary" onClick={() => set(null)}>
            + Tambah Perangkat
          </button>
        </div>
      </header>
      {list?.length === 0 && (
        <p className="panel">
          Belum ada perangkat. Pilih Simulasi untuk uji tanpa router.
        </p>
      )}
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
                Tes Koneksi
              </button>
              <button
                onClick={() =>
                  act(async () => {
                    const h = await api<NodeHealth>(base + "/health");
                    update((prev) => ({ ...prev, [r.id]: h }));
                  })
                }
              >
                Cek Kondisi
              </button>
              <button onClick={() => show([r])}>Lihat User Aktif</button>
              <button title="Edit" aria-label="Edit" onClick={() => set(r)}>
                <Pencil />
              </button>
              <button
                title="Hapus"
                aria-label="Hapus"
                className="danger"
                onClick={() =>
                  act(async () => {
                    if (confirm("Hapus " + r.name + "?")) {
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
        <Modal title="User Aktif" close={() => show(undefined)}>
          {view.map((r) => (
            <Sessions key={r.id} r={r} />
          ))}
        </Modal>
      )}
    </>
  );
}
