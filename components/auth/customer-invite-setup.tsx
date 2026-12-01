"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { PasswordField } from "./password-field";
import { validatePassword } from "@/lib/auth/password-policy";
import { useConnectionStatus } from "@/lib/connection/provider";
import { verifyCustomerInvitation, finishCustomerSetup } from "@/app/auth/invitation/actions";
import { LanguageToggle, useOnboardingLanguage } from "@/components/onboarding/shared";
import { authCopy } from "@/lib/onboarding/content";
import { AuthHelp, AuthSpinner, AuthTerms, authAlert, authButton, authCard, authInput, authTitle } from "./shared";

export function OpenCustomerInvite({ id }: { id: string }) {
  const router = useRouter();
  const token = useRef("");
  const [error, setError] = useState("");
  const [pending, submit] = useTransition();
  const offline = useConnectionStatus() === "offline";
  const language = useOnboardingLanguage();
  const copy = authCopy[language];
  return <main className="px-4 py-8"><section className={authCard} lang={language}>
    <LanguageToggle language={language} roomy />
    <h1 className={authTitle}>{copy.customerInvite}</h1>
    <p className="text-[#5B6F89]">{copy.customerInviteIntro}</p>
    {error && <p role="alert" className={authAlert}>{language === "en" ? error : copy.openInviteFailed}</p>}
    {offline && <p role="status" className={authAlert}>{copy.offline}</p>}
    <button type="button" className={authButton} disabled={offline || pending} onClick={() => {
      token.current ||= new URLSearchParams(window.location.hash.slice(1)).get("token_hash") ?? "";
      if (!token.current) return router.replace("/auth/invite-expired");
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      setError("");
      submit(async () => {
        try { const result = await verifyCustomerInvitation(id, token.current); if (result?.error) setError(result.error); }
        catch { setError("We couldn’t open the invitation. Try again shortly."); }
      });
    }}>{pending && <AuthSpinner />}{pending ? copy.busy : copy.openInvite}</button>
    <AuthHelp language={language} />
  </section></main>;
}

export function CreateInvitedPassword({ name, email }: { name: string; email: string }) {
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [pending, submit] = useTransition();
  const offline = useConnectionStatus() === "offline";
  const language = useOnboardingLanguage();
  const copy = authCopy[language];
  const failures = validatePassword(password, { fullName: name, email });
  const [submitted, setSubmitted] = useState(false);
  return <main className="px-4 py-8"><section className={authCard} lang={language}>
    <LanguageToggle language={language} roomy />
    <h1 className={authTitle}>{copy.welcome(name.split(/\s+/)[0])}</h1>
    {offline && <p role="status" className={authAlert}>{copy.offline}</p>}
    <form className="space-y-4" onSubmit={event => {
      event.preventDefault();
      setSubmitted(true);
      if (pending || offline || !agreed || failures.length) return;
      setError("");
      submit(async () => {
        try { const result = await finishCustomerSetup(password, agreed); if (result?.error) setError(result.error); }
        catch { setError("We couldn’t finish setup. Try again."); }
      });
    }}>
      <label className="block font-semibold">{copy.email}<input readOnly value={email} autoComplete="email" className={authInput}/></label>
      <PasswordField label={copy.makePassword} value={password} onChange={setPassword} failures={failures} identity={{ email, fullName: name }} disabled={pending}/>
      <AuthTerms language={language} agreed={agreed} onChange={setAgreed} />
      {submitted && failures.length > 0 && <p role="alert" className={authAlert}>{copy.rules[failures[0]]}</p>}
      {error && <p role="alert" className={authAlert}>{language === "en" ? error : copy.saveFailed}</p>}
      <button type="submit" disabled={offline || pending} className={authButton}>{pending && <AuthSpinner />}{pending ? copy.busy : copy.create}</button>
    </form>
    <AuthHelp language={language} />
  </section></main>;
}
