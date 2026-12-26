import "./globals.css";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { I18nProvider, type Lang } from "@/lib/i18n";

export const metadata = {
  title: "Netvoy",
  manifest: "/manifest.json",
  icons: { icon: "/icons/48.png", apple: "/icons/192.png" },
};

export default async function Layout({ children }: { children: ReactNode }) {
  const raw = (await cookies()).get("netvoy_lang")?.value;
  const lang: Lang = raw === "id" ? "id" : "en";
  return (
    <html lang={lang} data-theme="dark">
      <body>
        <I18nProvider initialLang={lang}>{children}</I18nProvider>
      </body>
    </html>
  );
}
