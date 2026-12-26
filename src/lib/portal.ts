export interface PortalPackageItem {
  name: string;
  durationMinutes: number;
  priceIdr: number;
}

export interface PortalOptions {
  businessName: string;
  subtitle: string;
  contact: string;
  theme: "dark" | "light";
  packages: PortalPackageItem[];
}

function esc(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDuration(minutes: number) {
  if (minutes % 1440 === 0) return `${minutes / 1440}d`;
  if (minutes % 60 === 0) return `${minutes / 60}h`;
  return `${minutes}m`;
}

function formatIdr(n: number) {
  return "Rp " + Math.round(n).toLocaleString("id-ID");
}

/**
 * Generates a standalone, offline-ready MikroTik Hotspot login.html page.
 * Submits the single voucher code as both username and password.
 */
export function buildPortalHtml(opts: PortalOptions): string {
  const dark = opts.theme !== "light";
  const bg = dark ? "#000000" : "#f8fafc";
  const card = dark ? "#0a0a0a" : "#ffffff";
  const border = dark ? "#242424" : "#e2e8f0";
  const ink = dark ? "#fafafa" : "#0f172a";
  const muted = dark ? "#888888" : "#475569";
  const inputBg = dark ? "#000000" : "#ffffff";
  const btnBg = dark ? "#ededed" : "#0a0a0a";
  const btnInk = dark ? "#0a0a0a" : "#ffffff";
  const chipBg = dark ? "#141414" : "#f1f5f9";

  const title = esc(opts.businessName || "WiFi Hotspot");
  const subtitle = esc(
    opts.subtitle || "Enter your voucher code to connect to the internet.",
  );
  const contact = esc(opts.contact || "");

  const planRows = opts.packages
    .map(
      (p) =>
        `<div class="plan"><span><b>${esc(p.name)}</b> <small>${formatDuration(p.durationMinutes)}</small></span><code>${formatIdr(p.priceIdr)}</code></div>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="pragma" content="no-cache">
<meta http-equiv="expires" content="-1">
<title>${title} — WiFi Login</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{min-height:100dvh;display:grid;place-items:center;padding:20px 16px;background:${bg};color:${ink};font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;-webkit-font-smoothing:antialiased}
.card{width:min(100%,380px);background:${card};border:1px solid ${border};border-radius:18px;padding:26px 22px 22px;display:grid;gap:14px}
.mark{width:44px;height:44px;margin:0 auto;border-radius:50%;display:grid;place-items:center;background:${chipBg};border:1px solid ${border}}
h1{text-align:center;font-size:20px;font-weight:600;letter-spacing:-.02em}
.sub{text-align:center;font-size:13px;color:${muted};line-height:1.45;margin-top:-6px}
.err{padding:10px 12px;border-radius:10px;background:rgba(220,38,38,.12);border:1px solid rgba(220,38,38,.35);color:#f87171;font-size:12.5px;text-align:center}
form{display:grid;gap:12px}
label{font-size:12.5px;font-weight:600;color:${muted};display:grid;gap:6px}
input[type=text]{width:100%;height:44px;padding:0 12px;border-radius:10px;border:1px solid ${border};background:${inputBg};color:${ink};font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:16px;font-weight:600;letter-spacing:.06em;text-align:center}
input[type=text]:focus{outline:2px solid ${btnBg};outline-offset:1px}
button{height:44px;border:0;border-radius:999px;background:${btnBg};color:${btnInk};font-size:14px;font-weight:600;cursor:pointer}
.plans{border-top:1px solid ${border};padding-top:12px;display:grid;gap:8px}
.plans-title{font-size:11.5px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:${muted}}
.plan{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;background:${chipBg};font-size:13px}
.plan small{color:${muted};font-weight:400;margin-left:4px}
.plan code{font-family:inherit;font-weight:600;font-variant-numeric:tabular-nums}
.foot{text-align:center;font-size:12px;color:${muted};border-top:1px solid ${border};padding-top:12px;line-height:1.45}
</style>
</head>
<body>
<main class="card">
  <div class="mark" aria-hidden="true">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19V5l14 14V5"/></svg>
  </div>
  <h1>${title}</h1>
  <p class="sub">${subtitle}</p>
  $(if error)<div class="err">$(error)</div>$(endif)
  <form name="login" action="$(link-login-only)" method="post" onsubmit="return doLogin()">
    <input type="hidden" name="dst" value="$(link-orig)">
    <input type="hidden" name="popup" value="true">
    <input type="hidden" name="username" value="">
    <input type="hidden" name="password" value="">
    <label>Voucher Code
      <input id="code" type="text" autocomplete="off" autocapitalize="characters" placeholder="NV-XXXXXX" required autofocus>
    </label>
    <button type="submit">Connect</button>
  </form>
  ${planRows ? `<section class="plans"><div class="plans-title">Available Packages</div>${planRows}</section>` : ""}
  ${contact ? `<p class="foot">${contact}</p>` : ""}
</main>
<script>
function doLogin(){
  var c=document.getElementById('code').value.trim();
  if(!c)return false;
  var f=document.login;
  f.username.value=c;
  f.password.value=c;
  return true;
}
</script>
</body>
</html>`;
}
