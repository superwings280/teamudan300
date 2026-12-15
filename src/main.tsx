import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import "./index.css";
import { setSwUpdateTrigger, triggerFreshReload } from "./lib/appVersion";

let swHadController =
  typeof navigator !== "undefined" &&
  "serviceWorker" in navigator &&
  Boolean(navigator.serviceWorker.controller);

if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!swHadController) {
      swHadController = true;
      return;
    }
    void triggerFreshReload();
  });
}

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    void triggerFreshReload();
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    const checkSwUpdate = () => {
      registration.update().catch(() => {});
    };
    checkSwUpdate();
    window.setInterval(checkSwUpdate, 45 * 1000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        checkSwUpdate();
      }
    });
    window.addEventListener("focus", checkSwUpdate);
  },
});

setSwUpdateTrigger(updateSW);

createRoot(document.getElementById("root")!).render(<App />);
