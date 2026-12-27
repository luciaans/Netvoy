"use client";
import {
  LayoutDashboard,
  Ticket,
  Package,
  Router,
  ChartColumn,
  Settings,
  LogOut,
} from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { api, act } from "./api";
import { useEffect } from "react";
import { useI18n, type DictKey } from "@/lib/i18n";
import type { Role } from "@/lib/auth";
import LangSwitch from "./LangSwitch";

const menus: readonly [string, DictKey, typeof LayoutDashboard][] = [
  ["/", "navOverview", LayoutDashboard],
  ["/vouchers", "navVouchers", Ticket],
  ["/packages", "navPackages", Package],
  ["/routers", "navDevices", Router],
  ["/reports", "navReports", ChartColumn],
];

export default function Nav({ role = "admin" }: { role?: Role }) {
  const path = usePathname();
  const { t } = useI18n();
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js");
  }, []);

  const visibleMenus =
    role === "cashier"
      ? menus.filter(([href]) => ["/", "/vouchers", "/reports"].includes(href))
      : menus;
  const currentKey =
    visibleMenus.find((m) => m[0] === path)?.[1] ?? "navSettings";

  return (
    <aside>
      <Link href="/" className="brand-link" aria-label={`Netvoy: ${t("navOverview")}`}>
        <Image
          className="brand"
          src="/icons/netvoy.png"
          alt="Netvoy"
          width={192}
          height={48}
          unoptimized
          loading="eager"
        />
      </Link>
      <Image
        className="mobile-brand md:hidden"
        src="/icons/orbit.png"
        width={28}
        height={28}
        alt="Netvoy"
        unoptimized
        loading="eager"
      />
      <b className="md:hidden">{t(currentKey)}</b>

      <nav aria-label="Main menu">
        {visibleMenus.map(([href, key, Icon]) => (
          <Link
            aria-current={path === href ? "page" : undefined}
            key={href}
            href={href}
          >
            <Icon aria-hidden="true" />
            <span>{t(key)}</span>
          </Link>
        ))}
      </nav>

      <LangSwitch />
      {role === "admin" && (
        <Link
          href="/settings"
          aria-label={t("navSettings")}
          aria-current={path === "/settings" ? "page" : undefined}
        >
          <Settings aria-hidden="true" />
          <span>{t("navSettings")}</span>
        </Link>
      )}
      <button
        type="button"
        aria-label={t("navLogout")}
        onClick={() =>
          act(async () => {
            await api("auth/logout", {});
            location.replace("/login");
          })
        }
      >
        <LogOut aria-hidden="true" />
        <span>{t("navLogout")}</span>
      </button>
    </aside>
  );
}
