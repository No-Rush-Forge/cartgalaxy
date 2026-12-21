import { useEffect, useState } from "react";

let cachedDeferredPrompt = null;
const listeners = new Set();

function notifyListeners() {
  const available = Boolean(cachedDeferredPrompt);
  listeners.forEach((cb) => cb(available));
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.navigator?.standalone === true;
    if (isStandalone) return;
    cachedDeferredPrompt = event;
    notifyListeners();
  });

  window.addEventListener("appinstalled", () => {
    cachedDeferredPrompt = null;
    notifyListeners();
  });
}

export function usePwaInstall() {
  const [canInstall, setCanInstall] = useState(Boolean(cachedDeferredPrompt));

  useEffect(() => {
    listeners.add(setCanInstall);
    setCanInstall(Boolean(cachedDeferredPrompt));
    return () => {
      listeners.delete(setCanInstall);
    };
  }, []);

  const promptInstall = async () => {
    if (!cachedDeferredPrompt) return false;
    cachedDeferredPrompt.prompt();
    const choice = await cachedDeferredPrompt.userChoice;
    if (choice?.outcome === "accepted") {
      cachedDeferredPrompt = null;
      notifyListeners();
    }
    return choice?.outcome === "accepted";
  };

  return { canInstall, promptInstall };
}
