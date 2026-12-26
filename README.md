<div align="center">
  <img src="./public/icons/512.png" alt="Netvoy" width="110" />
  <h1>Netvoy</h1>
  <p>Offline-first hotspot network and hourly internet voucher management platform built for remote and low-connectivity deployments.</p>

  <p>
    <img src="https://img.shields.io/badge/FRAMEWORK-NEXT.JS_16-111111?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/UI-REACT_19-111111?style=for-the-badge&logo=react&logoColor=white" alt="React 19" />
    <img src="https://img.shields.io/badge/LANGUAGE-TYPESCRIPT-111111?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  </p>
  <p>
    <img src="https://img.shields.io/badge/STYLING-TAILWIND_CSS_4-111111?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
    <img src="https://img.shields.io/badge/DATABASE-SQLITE_WAL-111111?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite WAL" />
    <img src="https://img.shields.io/badge/ROUTER-MIKROTIK_API-111111?style=for-the-badge&logo=mikrotik&logoColor=white" alt="MikroTik API" />
    <img src="https://img.shields.io/badge/LICENSE-ALL_RIGHTS_RESERVED-111111?style=for-the-badge" alt="All Rights Reserved" />
  </p>
</div>

---

## Overview

**Netvoy** is a self-hosted web and Progressive Web App (PWA) designed to manage local Wi-Fi hotspot routers and generate hourly internet vouchers. Built for remote areas with unreliable cellular signal or unstable grid power, it operates 100% locally with zero external CDN dependencies and works seamlessly across any internet uplink (Starlink, fiber ISP, 4G/5G modem, or wireless PTP).

## Key Features

- **100% Offline-First & PWA:** Runs locally on a PC, Mini PC, or Raspberry Pi with local assets, service worker caching, and responsive desktop/mobile UI.
- **Router & Node Management:** Supports both `MockRouterAdapter` (for local Wi-Fi testing without extra hardware) and `MikroTikRouterAdapter` (RouterOS API) with live CPU, RAM, active user, and battery/DC voltage monitoring.
- **Internet Packages & Hourly Vouchers:** Configure duration, upload/download rate limits, optional data quotas, and IDR pricing; generate single or batch vouchers (up to 100) with real-time status tracking (`unused`, `active`, `expired`, `revoked`).
- **Offline Printing & WhatsApp Export:** Built-in `@media print` layouts for **58mm Thermal**, **80mm Thermal**, and **A4** cut-out sheets, plus one-click WhatsApp text copy.
- **Active Session Control & Sales Reports:** Inspect connected clients (IP, MAC, remaining time, data usage), disconnect users on demand, view daily/monthly revenue breakdowns, and export CSV reports offline.

## Security & Offline-First Architecture

- **Unique Per-Install Setup:** First-run setup wizard creates the initial admin account with no hardcoded default credentials.
- **Encrypted Credentials:** Admin passwords are hashed with `scrypt` (`timingSafeEqual`); router API passwords are encrypted at rest with **AES-256-GCM** using an installation-local master key.
- **Hardened Sessions:** `HttpOnly`, `SameSite=Lax` HMAC-SHA256 signed session cookies with origin checks on mutations.
- **Power-Loss Resilience:** SQLite configured with `WAL` journal mode and `PRAGMA foreign_keys = ON`.

## Quick Start

```bash
npm install
npm run build
npm run start
```

Run the end-to-end verification suite (includes local RouterOS TCP mock and zero external network assertions):

```bash
npm test
```

## Documentation

- [Product Requirements Document (PRD)](./docs/PRD.md)
- [Technical Architecture & Database Schema](./docs/ARCHITECTURE.md)
- [UI Design System](./docs/UI_DESIGN_SYSTEM.md)
- [Build Prompt & Milestones](./docs/BUILD_PROMPT.md)

## License

Copyright (c) 2026 **luciaans** — **All Rights Reserved**.  
See [LICENSE](./LICENSE) for full terms. Unauthorized copying, modification, or distribution is prohibited.
