import { useEffect } from "react";

const eventKey = "terahub.session-change";

export function finishSessionChange(destination: string) {
  // Notify other tabs without exposing the session or any account details.
  try {
    localStorage.setItem(eventKey, String(Date.now()));
  } catch {
    // Storage may be disabled. The current tab still needs a fresh document.
  }
  // Drop the previous account's Next.js router cache and replace the form or
  // signed-in page, so Back cannot restore that entry.
  window.location.replace(destination);
}

export function useSessionNavigation() {
  useEffect(() => {
    function refresh() {
      document.documentElement.style.visibility = "hidden";
      window.location.reload();
    }
    function onStorage(event: StorageEvent) {
      if (event.key === eventKey) refresh();
    }
    function onHide(event: PageTransitionEvent) {
      if (event.persisted) document.documentElement.style.visibility = "hidden";
    }
    function onShow(event: PageTransitionEvent) {
      // A browser snapshot can predate login, logout, or session expiry.
      if (event.persisted) refresh();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("pagehide", onHide);
    window.addEventListener("pageshow", onShow);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);
}
