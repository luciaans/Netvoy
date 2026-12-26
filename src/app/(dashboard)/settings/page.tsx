"use client";
import { Form, useData } from "@/components/ui";
import { api, notify } from "@/components/api";
import type { Settings } from "@/lib/models";
import { useI18n } from "@/lib/i18n";

export default function Page() {
  const { t } = useI18n();
  const [settings, reload] = useData<Settings>("settings");
  return (
    <>
      <h1>{t("navSettings")}</h1>
      {settings && (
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
    </>
  );
}
