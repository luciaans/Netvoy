"use client";
import { Form, useData } from "@/components/ui";
import { api, notify } from "@/components/api";
import type { Settings } from "@/lib/models";
export default function Page() {
  const [settings, reload] = useData<Settings>("settings");
  return (
    <>
      <h1>Pengaturan</h1>
      {settings && (
        <section className="panel max-w-xl">
          <Form
            submit={async (d) => {
              await api("settings", Object.fromEntries(d), "PATCH");
              reload();
              notify("Pengaturan tersimpan");
            }}
          >
            <label>
              Nama usaha / hotspot
              <input
                name="businessName"
                required
                maxLength={100}
                defaultValue={settings.businessName}
              />
            </label>
            <label>
              Catatan struk
              <input name="note" maxLength={100} defaultValue={settings.note} />
            </label>
          </Form>
        </section>
      )}
    </>
  );
}
