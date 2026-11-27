"use client";

import { useEffect } from "react";

/** Registers /sw.js, which shows an offline page when Life OS can't be reached. */
export function ServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
        // Not available (e.g. plain http on another device). The app works without it.
      });
    }
  }, []);
  return null;
}
