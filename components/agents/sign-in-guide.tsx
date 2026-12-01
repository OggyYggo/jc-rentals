"use client";

import { LanguageToggle, useOnboardingLanguage } from "@/components/onboarding/shared";
import { authCopy, onboardingCopy } from "@/lib/onboarding/content";
import { staffCard } from "@/components/staff/shared";

export function AgentSignInGuide() {
  const language = useOnboardingLanguage();
  const guide = authCopy[language].guide;
  return <details className={staffCard} lang={language}>
    <summary className="min-h-11 cursor-pointer py-2 font-semibold outline-offset-4">
      {guide.title} <span className="ml-2 font-normal text-[#5B6F89]">{onboardingCopy[language].minute(1)}</span>
    </summary>
    <LanguageToggle language={language} />
    <ol className="mt-3 list-decimal space-y-2 pl-5">{guide.steps.map(step => <li key={step}>{step}</li>)}</ol>
  </details>;
}
