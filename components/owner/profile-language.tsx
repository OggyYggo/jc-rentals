"use client";

import { LanguageToggle, useOnboardingLanguage } from "@/components/onboarding/shared";

export function OwnerProfileLanguage() {
  const language = useOnboardingLanguage();
  return <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-4 py-2 font-semibold">
    <span className="text-sm">{language === "ceb" ? "Pinulongan" : "Language"}</span>
    <LanguageToggle language={language} roomy />
  </div>;
}
