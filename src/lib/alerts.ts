import { decrypt } from "./crypto";
import { check, settings } from "./db";

const lastSent = new Map<string, number>();
const COOLDOWN_MS = 10 * 60 * 1000;

export function getVoltageThreshold() {
  const raw = Number(settings().voltageThreshold);
  return Number.isFinite(raw) && raw >= 5 && raw <= 60 ? raw : 11.5;
}

async function postTelegram(token: string, chatId: string, text: string) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text }),
        signal: ctrl.signal,
      },
    );
    return res.ok;
  } finally {
    clearTimeout(timer);
  }
}

export async function notifyStatusChange(
  deviceName: string,
  prevStatus: string,
  nextStatus: string,
  voltage: number | null,
  threshold: number,
) {
  if (prevStatus === nextStatus || prevStatus === "unknown") return;
  const s = settings();
  if (s.alertsEnabled !== "1" || !s.telegramBotTokenEncrypted || !s.telegramChatId)
    return;

  const key = `${deviceName}:${nextStatus}`;
  const now = Date.now();
  if (now - (lastSent.get(key) ?? 0) < COOLDOWN_MS) return;

  let text = "";
  if (nextStatus === "offline") {
    text = `[Netvoy] Node OFFLINE: ${deviceName}`;
  } else if (nextStatus === "warning") {
    text = `[Netvoy] Low voltage on ${deviceName}: ${voltage ?? "?"}V (min ${threshold}V)`;
  } else if (
    nextStatus === "online" &&
    (prevStatus === "offline" || prevStatus === "warning")
  ) {
    text = `[Netvoy] Node RECOVERED: ${deviceName}`;
  }
  if (!text) return;

  try {
    const token = decrypt(s.telegramBotTokenEncrypted);
    if (await postTelegram(token, s.telegramChatId, text)) {
      lastSent.set(key, now);
    }
  } catch {
    /* silent when offline */
  }
}

export async function sendTestTelegram() {
  const s = settings();
  check(
    s.telegramBotTokenEncrypted && s.telegramChatId,
    "Konfigurasi Telegram belum lengkap",
  );
  const token = decrypt(s.telegramBotTokenEncrypted);
  const ok = await postTelegram(
    token,
    s.telegramChatId,
    `[Netvoy] Test alert from ${s.businessName || "Netvoy"}`,
  ).catch(() => false);
  check(ok, "Gagal mengirim pesan Telegram. Periksa token, chat ID, dan koneksi.", 502);
  return { sent: true };
}
