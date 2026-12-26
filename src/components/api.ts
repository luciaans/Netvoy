export async function api<T = void>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
): Promise<T> {
  const res = await fetch("/api/" + path, {
    method,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (res.status === 401 && path !== "auth/login") location.replace("/login");
  const json = await res.json();
  if (!json.ok) throw Error(json.error);
  return json.data;
}
export function notify(message: string, error = false) {
  document.querySelector(".notice")?.remove();
  const notice = document.createElement("div");
  notice.className = "notice";
  notice.setAttribute("role", error ? "alert" : "status");
  notice.textContent = message;
  (document.querySelector("dialog[open]") ?? document.body).append(notice);
  window.setTimeout(() => notice.remove(), error ? 6000 : 2600);
}
export async function act(fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e) {
    notify((e as Error).message, true);
  }
}
export function money(value: number) {
  return "Rp " + value.toLocaleString("id-ID");
}
