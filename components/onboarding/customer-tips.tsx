"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { onboardingCopy } from "@/lib/onboarding/content";
import { readStorage, writeStorage } from "@/lib/onboarding/storage";
import { secondary, useOnboardingLanguage, useUnobstructedPage } from "./shared";

const disabledKey = "kuyog-customer-tips-disabled";
const changeEvent = "kuyog-customer-tips-change";

function subscribeTips(notify: () => void) {
  window.addEventListener(changeEvent, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(changeEvent, notify);
    window.removeEventListener("storage", notify);
  };
}

let disabledHere = false;
function tipsDisabled() {
  return disabledHere || Boolean(readStorage(disabledKey));
}

export function CustomerQrTip({ kind, eligible = true }: { kind: "payment" | "pickup"; eligible?: boolean }) {
  const language = useOnboardingLanguage();
  const copy = onboardingCopy[language];
  const unobstructed = useUnobstructedPage();
  const disabled = useSyncExternalStore(subscribeTips, tipsDisabled, () => true);
  const [showing, setShowing] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const key = `kuyog-customer-${kind}-tip-seen`;

  useEffect(() => {
    if (!eligible || !unobstructed || disabled || readStorage(key)) return;
    const frame = requestAnimationFrame(() => {
      setShowing(true);
      writeStorage(key, "1");
    });
    return () => cancelAnimationFrame(frame);
  }, [disabled, eligible, key, unobstructed]);

  if (!eligible || !unobstructed || disabled || !showing || dismissed) return null;
  return <aside lang={language} className="relative mt-3 rounded-xl bg-[#0A3D91] px-3 pt-3 text-sm text-white print:hidden">
    <span aria-hidden className="absolute -top-1.5 left-6 size-3 rotate-45 bg-[#0A3D91]" />
    <p><strong>{kind === "payment" ? copy.payTitle : copy.passTitle}</strong> {kind === "payment" ? copy.payTip : copy.passTip}</p>
    <div className="flex flex-wrap gap-x-1">
      <button type="button" className={`${secondary} !text-white hover:!bg-white/15 focus-visible:!outline-white`} onClick={() => setDismissed(true)}>{copy.gotIt}</button>
      {kind === "payment" && <button type="button" className={`${secondary} !text-white hover:!bg-white/15 focus-visible:!outline-white`} onClick={() => {
        if (writeStorage(disabledKey, "1")) disabledHere = true;
        setDismissed(true);
        window.dispatchEvent(new Event(changeEvent));
      }}>{copy.disable}</button>}
    </div>
  </aside>;
}
