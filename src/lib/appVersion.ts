const LAST_RELOAD_KEY = "UDAN_LAST_APP_RELOAD_AT";
const RELOAD_COOLDOWN_MS = 12000;

let initialServerVersion = "";
let initialEntryScript = "";
let swUpdateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let reloadScheduled = false;

export interface ServerVersionPayload {
  version?: string;
  entryScript?: string;
}

function getCurrentDomEntryScript(): string {
  if (typeof document === "undefined") return "";
  const scripts = Array.from(document.querySelectorAll<HTMLScriptElement>('script[type="module"][src]'));
  for (const s of scripts) {
    const src = s.getAttribute("src") || "";
    if (src.includes("/assets/")) {
      return src;
    }
  }
  return "";
}

export function setSwUpdateTrigger(fn: (reloadPage?: boolean) => Promise<void>): void {
  swUpdateFn = fn;
}

export async function clearOutdatedAppCaches(): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window)) return;
  try {
    const keys = await window.caches.keys();
    await Promise.all(
      keys
        .filter((k) => !k.includes("google-fonts") && !k.includes("gstatic-fonts"))
        .map((k) => window.caches.delete(k))
    );
  } catch {
    // Ignore cache API restrictions
  }
}

export async function triggerFreshReload(): Promise<void> {
  if (typeof window === "undefined" || reloadScheduled) return;
  try {
    const last = Number(sessionStorage.getItem(LAST_RELOAD_KEY) || "0");
    if (last > 0 && Date.now() - last < RELOAD_COOLDOWN_MS) {
      return;
    }
    sessionStorage.setItem(LAST_RELOAD_KEY, String(Date.now()));
  } catch {
    // Ignore storage errors
  }

  reloadScheduled = true;
  await clearOutdatedAppCaches();
  if (swUpdateFn) {
    try {
      await swUpdateFn(true);
      return;
    } catch {
      // Fallback to hard reload
    }
  }
  window.location.reload();
}

export function handleIncomingServerVersion(payload?: ServerVersionPayload | null): void {
  if (!payload || typeof window === "undefined") return;
  const serverVersion = String(payload.version || "").trim();
  const serverEntry = String(payload.entryScript || "").trim();
  const domEntry = getCurrentDomEntryScript();

  // If production index-XYZ.js changed on the server vs currently running DOM script, force update immediately
  if (serverEntry && domEntry && serverEntry !== domEntry) {
    void triggerFreshReload();
    return;
  }

  if (!serverVersion) return;

  if (!initialServerVersion) {
    initialServerVersion = serverVersion;
    if (serverEntry) initialEntryScript = serverEntry;
    return;
  }

  if (serverVersion !== initialServerVersion || (serverEntry && initialEntryScript && serverEntry !== initialEntryScript)) {
    void triggerFreshReload();
  }
}

export async function checkLiveAppVersion(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const res = await fetch(`/api/version?t=${Date.now()}`, {
      cache: "no-store",
      credentials: "same-origin",
      headers: { "X-Requested-With": "XMLHttpRequest" },
    });
    if (!res.ok) return;
    const data = (await res.json()) as { success?: boolean; version?: string; entryScript?: string };
    if (data?.success) {
      handleIncomingServerVersion({
        version: data.version,
        entryScript: data.entryScript,
      });
    }
  } catch {
    // Ignore transient network errors while offline
  }
}
