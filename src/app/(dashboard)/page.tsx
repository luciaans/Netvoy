"use client";
import Link from "next/link";
import { Metrics, useData } from "@/components/ui";
import { money } from "@/components/api";
import type { Summary } from "@/lib/models";
import { ArrowRight, ArrowUpRight, Plus, RefreshCw, TriangleAlert } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const TICKS = 31;
const GAUGE_ARC = "M30 125 A90 90 0 0 1 210 125";
const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
  const r1 = 104,
    r2 = i % 5 === 0 ? 113 : 109;
  return {
    x1: 120 + r1 * Math.cos(a),
    y1: 125 - r1 * Math.sin(a),
    x2: 120 + r2 * Math.cos(a),
    y2: 125 - r2 * Math.sin(a),
  };
});

function HealthGauge({ score }: { score: number }) {
  const { t } = useI18n();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const lit = clamped > 0 ? Math.round((clamped / 100) * (TICKS - 1)) : -1;
  const angle = Math.PI - (clamped / 100) * Math.PI;
  const kx = 120 + 90 * Math.cos(angle);
  const ky = 125 - 90 * Math.sin(angle);
  return (
    <div className="cb-gauge">
      <svg
        viewBox="0 0 240 136"
        role="img"
        aria-label={`${t("networkHealth")} ${clamped} ${t("of100Points")}`}
      >
        <g>
          {TICK_LINES.map((tLine, i) => (
            <line
              key={i}
              x1={tLine.x1}
              y1={tLine.y1}
              x2={tLine.x2}
              y2={tLine.y2}
              stroke="#ededeb"
              strokeWidth={2}
              strokeLinecap="round"
              style={{ opacity: i <= lit ? 0.85 : 0.14 }}
            />
          ))}
        </g>
        <path
          d={GAUGE_ARC}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={16}
          strokeLinecap="round"
        />
        <path
          d={GAUGE_ARC}
          fill="none"
          stroke="#ededeb"
          strokeWidth={16}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${clamped} 100`}
        />
        <circle
          r={10}
          cx={kx}
          cy={ky}
          fill="#1a1a1a"
          stroke="#ededeb"
          strokeWidth={3}
        />
        <circle r={4} cx={kx} cy={ky} fill="#ededeb" />
      </svg>
      <div className="cb-gauge-val">
        <b>{clamped}</b>
        <small>{t("of100Points")}</small>
      </div>
    </div>
  );
}

export default function Page() {
  const { t } = useI18n();
  const [s, reload, loading] = useData<Summary>("dashboard/summary", 30000);
  if (!s)
    return (
      <p role="status" className="loading">
        {t("checkingNetwork")}
      </p>
    );
  const totalDev = s.devices.length;
  const online = s.devices.filter((d) => d.online).length;
  const warnings = s.devices.filter((d) => d.status === "warning").length;
  const troubled = s.devices.filter(
    (d) => d.status === "offline" || d.status === "warning",
  );
  const onlinePct = totalDev ? Math.round((online / totalDev) * 100) : 0;
  const score = totalDev
    ? Math.max(0, Math.round((online / totalDev) * 100 - warnings * 15))
    : 0;
  const healthNote = !totalDev
    ? [t("healthNoDevTitle"), t("healthNoDevDesc")]
    : score >= 90
      ? [t("healthGoodTitle"), t("healthGoodDesc")]
      : score >= 60
        ? [t("healthWarnTitle"), t("healthWarnDesc")]
        : [t("healthBadTitle"), t("healthBadDesc")];

  const barHeights = [
    Math.max(24, Math.min(100, s.month ? Math.round((s.month / Math.max(s.month, 1)) * 65) : 35)),
    Math.max(30, Math.min(100, s.today.total ? 78 : 42)),
    s.today.total > 0 ? 100 : 28,
  ];
  const eqHeights = [0.4, 0.65, 0.52, 0.85, 0.7, Math.min(1, 0.35 + s.active * 0.12)];

  return (
    <>
      <header className="overview">
        <div>
          <h1>{t("navOverview")}</h1>
          <p>
            {t("hello")}, {s.businessName}
          </p>
        </div>
        <div className="actions">
          <span className="cb-live-pill" title={t("onlineUsersTitle")}>
            <span className="cb-ping" aria-hidden="true" />
            <span>
              <code>{s.active}</code> {t("onlineWord")}
            </span>
          </span>
          <Link className="primary" href="/vouchers">
            <Plus />
            {t("createVoucher")}
          </Link>
        </div>
      </header>

      {troubled.length > 0 && (
        <section className="alert-banner" role="alert">
          <TriangleAlert aria-hidden="true" />
          <div>
            <b>{t("alertBannerTitle")}</b>
            <p>
              {troubled
                .map(
                  (d) =>
                    `${d.name} (${d.status === "offline" ? t("status_offline") : `${t("status_warning")} ${d.voltage ?? ""}V`})`,
                )
                .join(" · ")}
            </p>
          </div>
          <Link href="/routers">{t("manageDevices")}</Link>
        </section>
      )}

      <section className="cb-kpi-grid" aria-label={t("navOverview")}>
        <article className="cb-tile cb-t1">
          <h2>{t("kpiTodayRevenue")}</h2>
          <div className="cb-tile-body">
            <div>
              <code>{money(s.today.total)}</code>
              <small>
                {t("thisMonth")} <code>{money(s.month)}</code>
              </small>
            </div>
            <div className="cb-mini-bars" aria-hidden="true">
              {barHeights.map((h, i) => (
                <span key={i} className="cb-mini-bar">
                  <i style={{ height: h + "%", opacity: i === 2 ? 1 : 0.45 }} />
                </span>
              ))}
            </div>
          </div>
          <Link href="/reports" className="cb-tile-foot">
            {t("seeReports")}
            <ArrowRight aria-hidden="true" />
          </Link>
        </article>

        <article className="cb-tile cb-t2">
          <h2>{t("kpiVouchersSold")}</h2>
          <div className="cb-tile-body">
            <div>
              <code>{s.today.count} pcs</code>
              <small>
                {s.today.packages.length} {t("packagesSoldSuffix")}
              </small>
            </div>
            <svg viewBox="0 0 84 40" className="cb-spark" aria-hidden="true">
              <path
                d="M4 32 L20 26 L36 28 L52 16 L68 18 L80 8"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="80" cy="8" r="3.5" fill="currentColor" />
            </svg>
          </div>
          <Link href="/vouchers" className="cb-tile-foot">
            {t("createVoucher")}
            <ArrowRight aria-hidden="true" />
          </Link>
        </article>

        <article className="cb-tile cb-t3">
          <h2>{t("kpiActiveUsers")}</h2>
          <div className="cb-tile-body">
            <div>
              <code>{s.active}</code>
              <small>{t("currentlyConnected")}</small>
            </div>
            <div className="cb-eq" aria-hidden="true">
              {eqHeights.map((v, i) => (
                <span key={i}>
                  <i style={{ height: Math.round(v * 100) + "%" }} />
                </span>
              ))}
            </div>
          </div>
          <Link href="/routers" className="cb-tile-foot">
            {t("seeDevices")}
            <ArrowRight aria-hidden="true" />
          </Link>
        </article>

        <article className="cb-tile cb-t4">
          <h2>{t("kpiRoutersOnline")}</h2>
          <div className="cb-tile-body">
            <div>
              <code>
                {online} / {totalDev}
              </code>
              <small>
                {onlinePct}% {t("activeSuffix")}
              </small>
            </div>
            <span className="cb-ring" aria-hidden="true">
              <svg viewBox="0 0 44 44">
                <circle
                  cx="22"
                  cy="22"
                  r="17"
                  fill="none"
                  strokeWidth="5"
                  stroke="rgba(18,18,18,0.14)"
                />
                <circle
                  cx="22"
                  cy="22"
                  r="17"
                  fill="none"
                  strokeWidth="5"
                  stroke="currentColor"
                  strokeLinecap="round"
                  pathLength={100}
                  strokeDasharray={`${onlinePct} 100`}
                />
              </svg>
              <b>{onlinePct}%</b>
            </span>
          </div>
          <Link href="/routers" className="cb-tile-foot">
            {t("manageDevices")}
            <ArrowRight aria-hidden="true" />
          </Link>
        </article>
      </section>

      <div className="monitor">
        <section className="cb-ocean" aria-label={t("networkHealth")}>
          <header>
            <h2>{t("networkHealth")}</h2>
          </header>
          <HealthGauge score={score} />
          <div className="cb-ocean-note">
            <h3>{healthNote[0]}</h3>
            <p>{healthNote[1]}</p>
          </div>
          <Link href="/routers" className="cb-ocean-link">
            {t("manageDevices")}
            <ArrowRight aria-hidden="true" />
          </Link>
        </section>

        <section className="panel nodes">
          <header>
            <h2>{t("deviceStatus")}</h2>
            <button disabled={loading} onClick={reload}>
              <RefreshCw className={loading ? "spin" : ""} />
              {t("refresh")}
            </button>
          </header>
          {s.devices.map((r) => (
            <article key={r.id}>
              <Metrics r={r} />
            </article>
          ))}
          {!s.devices.length && (
            <p>
              {t("noRoutersYet")} <Link href="/routers">{t("addDeviceLink")}</Link>
            </p>
          )}
        </section>

        <section className="panel breakdown">
          <header>
            <h2>{t("todaysSales")}</h2>
            <Link href="/reports" aria-label={t("openReports")}>
              <ArrowUpRight />
            </Link>
          </header>
          {s.today.packages.map((p, i) => (
            <article key={i}>
              <header>
                <b>{p.name}</b>
                <code>{money(p.total)}</code>
              </header>
              <div className="track">
                <i style={{ width: (100 * p.count) / s.today.count + "%" }} />
              </div>
              <small>
                {p.count} {t("vouchersCountSuffix")}
              </small>
            </article>
          ))}
          {!s.today.count && <p>{t("noVouchersSoldToday")}</p>}
        </section>
      </div>
    </>
  );
}
