import "./globals.css";
import type { ReactNode } from "react";
export const metadata = {
  title: "Netvoy",
  manifest: "/manifest.json",
  icons: { icon: "/icons/48.png", apple: "/icons/192.png" },
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" data-theme="dark">
      <body>{children}</body>
    </html>
  );
}
