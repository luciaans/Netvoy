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

const menus = [
  ["/", "Ringkasan", LayoutDashboard],
  ["/vouchers", "Voucher", Ticket],
  ["/packages", "Paket", Package],
  ["/routers", "Perangkat", Router],
  ["/reports", "Laporan", ChartColumn],
] as const;

export default function Nav() {
  const path = usePathname();
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js");
  }, []);

  return (
    <aside>
      <Link href="/" className="brand-link" aria-label="Netvoy: Ringkasan">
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
      <b className="md:hidden">
        {menus.find((m) => m[0] === path)?.[1] || "Pengaturan"}
      </b>

      <nav aria-label="Menu utama">
        {menus.map(([href, name, Icon]) => (
          <Link
            aria-current={path === href ? "page" : undefined}
            key={href}
            href={href}
          >
            <Icon aria-hidden="true" />
            <span>{name}</span>
          </Link>
        ))}
      </nav>

      <Link
        href="/settings"
        aria-label="Pengaturan"
        aria-current={path === "/settings" ? "page" : undefined}
      >
        <Settings aria-hidden="true" />
        <span>Pengaturan</span>
      </Link>
      <button
        type="button"
        aria-label="Keluar"
        onClick={() =>
          act(async () => {
            await api("auth/logout", {});
            location.replace("/login");
          })
        }
      >
        <LogOut aria-hidden="true" />
        <span>Keluar</span>
      </button>
    </aside>
  );
}
