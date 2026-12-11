"use client";

import { useEffect } from "react";
import { ensureServiceWorker } from "@/lib/notifications/service-worker";

export function SWRegister() {
  useEffect(() => {
    const register = () => { void ensureServiceWorker()?.catch(() => {}); };
    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
