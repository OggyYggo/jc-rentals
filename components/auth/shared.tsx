"use client";

import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useConnectionStatus } from "@/lib/connection/provider";
import { authCopy, type Language } from "@/lib/onboarding/content";
import { LanguageToggle, useOnboardingLanguage } from "@/components/onboarding/shared";
import { contactInfo, isContactPlaceholder } from "@/lib/site/contact-info";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A47B1]";
export const authInput = `h-[60px] w-full rounded-xl border border-[#AFC5DC] bg-white px-3 text-[19px] text-[#0F2342] disabled:opacity-65 ${focus}`;
const authButtonBase = `inline-flex min-h-[60px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-center text-lg font-semibold disabled:opacity-55 ${focus}`;
export const authButton = `${authButtonBase} bg-[#0A47B1] text-white hover:bg-[#0A3D91]`;
export const authSecondaryButton = `${authButtonBase} border border-[#AFC5DC] bg-white text-[#0A47B1] hover:bg-[#EAF4FF]`;
export const authLink = `inline-flex min-h-11 items-center justify-center rounded-md text-[17px] font-semibold text-[#0A47B1] underline underline-offset-4 disabled:opacity-55 ${focus}`;
export const authCard = "mx-auto w-full max-w-[460px] space-y-4 rounded-2xl border border-[#D6E6F7] bg-white p-4 font-body text-[17px] leading-relaxed text-[#0F2342] shadow-sm sm:p-7";
export const authTitle = "break-words font-heading text-3xl font-bold leading-tight";
export const authAlert = "rounded-xl bg-[#FFF2D6] p-3 text-[#784F00]";

export function AuthSpinner() {
  return <LoaderCircle className="size-5 shrink-0 animate-spin" aria-hidden="true" />;
}

export function SlowAuthStatus({ language }: { language: Language }) {
  const connection = useConnectionStatus();
  const [delayed, setDelayed] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setDelayed(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);
  return connection !== "offline" && (delayed || connection === "slow")
    ? <p role="status" className={authAlert}>{authCopy[language].slow}</p> : null;
}

export function InviteReady({ name, business, children }: { name: string; business: string; children: ReactNode }) {
  const language = useOnboardingLanguage();
  const copy = authCopy[language];
  return <section lang={language} className={authCard}>
    <LanguageToggle language={language} roomy />
    <h1 className={authTitle}>{copy.welcome(name.trim().split(/\s+/)[0])}</h1>
    <p>{copy.inviteReady(business)}</p>
    {children}
    <AuthHelp language={language} />
  </section>;
}

export function AuthHelp({ language }: { language: Language }) {
  const copy = authCopy[language];
  const phone = isContactPlaceholder(contactInfo.phone) ? null : contactInfo.phone;
  const messenger = isContactPlaceholder(contactInfo.messengerUrl) ? null : contactInfo.messengerUrl;
  return <aside className="rounded-xl bg-[#F3F9FF] p-3 text-[#5B6F89]">
    <Link href="/contact" className={authLink}>{copy.help}</Link>
    <p>{phone || messenger ? copy.contactWays : copy.contact}</p>
    {phone && <a className={authLink} href={`tel:${contactInfo.phone.replace(/[^\d+]/g, "")}`}>{phone}</a>}
    {messenger && <a className={authLink} href={messenger}>Messenger</a>}
  </aside>;
}

export function AuthTerms({ language, agreed, onChange }: { language: Language; agreed: boolean; onChange: (value: boolean) => void }) {
  const copy = authCopy[language];
  return <div className="flex min-h-11 items-center gap-3">
    <input id="auth-terms" type="checkbox" aria-label={`${copy.agree} ${copy.terms} ${copy.and} ${copy.privacy}`} required checked={agreed} onChange={event => onChange(event.target.checked)} className="size-6 shrink-0 accent-[#0A47B1]" />
    <div><label htmlFor="auth-terms">{copy.agree}</label>{" "}
      <Link href="/terms" className={authLink} target="_blank">{copy.terms}</Link>{" "}{copy.and}{" "}
      <Link href="/privacy" className={authLink} target="_blank">{copy.privacy}</Link>
    </div>
  </div>;
}
