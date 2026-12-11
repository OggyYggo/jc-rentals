"use client";

import { X } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { pushEnvironment } from "@/lib/notifications/push-browser";
import { readStorage, writeStorage } from "@/lib/onboarding/storage";

interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

const visitsKey = "kuyog-install-visits";
const dismissedKey = "kuyog-install-dismissed";
const dismissalPeriod = 30 * 24 * 60 * 60 * 1000;
const hiddenPath = /^\/(?:login|signup|auth|checkout|payment|payments|receipt|staff|agent|admin|admin-setup|owner-setup)(?:\/|$)|^\/account\/bookings\/[^/]+\/pay(?:\/|$)|^\/owner\/(?:credits\/top-up|payments|payment-settings)(?:\/|$)/;

export function InstallPrompt() {
  const pathname = usePathname();
  const search = useSearchParams();
  const lastPath = useRef<string | null>(null);
  const visitCount = useRef(0);
  const [eligible, setEligible] = useState(false);
  const [iosSafari, setIosSafari] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    const standalone = window.matchMedia("(display-mode: standalone)");
    const updateDisplay = () => {
      const environment = pushEnvironment();
      setInstalled(environment.installed);
      setIosSafari(environment.ios && /Version\/[\d.]+.*Safari\//.test(navigator.userAgent) &&
        !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent));
    };
    const markInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    const capture = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallEvent);
    };
    updateDisplay();
    standalone.addEventListener("change", updateDisplay);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", markInstalled);
    return () => {
      standalone.removeEventListener("change", updateDisplay);
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", markInstalled);
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || lastPath.current === pathname) return;
    lastPath.current = pathname;
    visitCount.current = Math.max(visitCount.current, Number(readStorage(visitsKey, true)) || 0) + 1;
    writeStorage(visitsKey, String(visitCount.current), true);
    const dismissedAt = Number(readStorage(dismissedKey));
    setEligible(visitCount.current >= 2 && (!dismissedAt || Date.now() - dismissedAt >= dismissalPeriod));
  }, [pathname]);

  function dismiss() {
    writeStorage(dismissedKey, String(Date.now()));
    setDismissed(true);
  }

  async function install() {
    if (!installEvent) return;
    setInstallEvent(null);
    try {
      const result = await installEvent.prompt();
      if (result.outcome === "dismissed") dismiss();
      else setInstalled(true);
    } catch {
      // The browser can expire an install event before the user acts.
    }
  }

  const bookingStep = /^\/cars\/[^/]+$/.test(pathname) && search.has("step");
  if (!eligible || dismissed || installed || hiddenPath.test(pathname) || bookingStep || (!iosSafari && !installEvent)) return null;

  return (
    <div className="bg-[#F3F9FF] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <aside aria-label="Install Kuyog Bohol" className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-2 text-sm text-[#0F2342]">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Install Kuyog Bohol</p>
          {iosSafari && <p>Tap Share, then Add to Home Screen</p>}
          {/^\/owner(?:\/|$)/.test(pathname) && <p className="text-[#5B6F89]">Install the app to get booking alerts</p>}
        </div>
        {!iosSafari && <button type="button" onClick={() => void install()} className="min-h-11 rounded-lg bg-[#0A47B1] px-4 font-semibold text-white">Install</button>}
        <button type="button" onClick={dismiss} aria-label="Dismiss install prompt" className="grid size-11 shrink-0 place-items-center rounded-lg text-[#5B6F89] hover:bg-blue-100">
          <X size={18} aria-hidden />
        </button>
      </aside>
    </div>
  );
}
