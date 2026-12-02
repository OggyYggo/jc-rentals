"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { isAuthApiError } from "@supabase/supabase-js";
import { useConnectionStatus } from "@/lib/connection/provider";
import { authCopy, type Language } from "@/lib/onboarding/content";
import { createClient } from "@/lib/supabase/client";
import { emailCodeCooldownMs, emailCodeLength, emailCodeWindowMs, normalizeEmailCode, reserveEmailCode } from "@/lib/auth/email-code";
import { TurnstileBox, type TurnstileBoxHandle } from "@/components/turnstile/TurnstileBox";
import { AuthSpinner, AuthTerms, authAlert, authButton, authInput, authLink, authTitle } from "./shared";

type Props = {
  language: Language;
  configured: boolean;
  signup: boolean;
  email: string;
  setEmail: (value: string) => void;
  name: string;
  setName: (value: string) => void;
  phone: string;
  setPhone: (value: string) => void;
  lockedEmail?: boolean;
  agreed: boolean;
  setAgreed: (value: boolean) => void;
  onVerified: () => Promise<void>;
  onBusy: (busy: boolean) => void;
};

type CodeError = "badEmail" | "badPhone" | "acceptTerms" | "tooMany" | "captcha" | "noAccount" | "emailUnavailable" | "unavailable" | "expiredCode" | "wrongCode";

export function EmailCodeForm({ language, configured, signup, email, setEmail, name, setName, phone, setPhone, lockedEmail, agreed, setAgreed, onVerified, onBusy }: Props) {
  const copy = authCopy[language];
  const id = useId();
  const [sentTo, setSentTo] = useState("");
  const [sentAt, setSentAt] = useState(0);
  const [firstSentAt, setFirstSentAt] = useState(0);
  const [now, setNow] = useState(0);
  const [token, setToken] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<CodeError>();
  const turnstile = useRef<TurnstileBoxHandle>(null);
  const offline = useConnectionStatus() === "offline";
  const captchaEnabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const remaining = Math.max(0, Math.ceil((sentAt + emailCodeCooldownMs - now) / 1000));
  const canSend = configured && !busy && !offline && (!captchaEnabled || Boolean(captcha));
  const codeInput = useRef<HTMLInputElement>(null);

  function toggleBusy(value: boolean) {
    inFlight.current = value;
    setBusy(value);
    onBusy(value);
  }

  useEffect(() => {
    if (!sentTo) return;
    codeInput.current?.focus();
  }, [sentTo]);

  useEffect(() => {
    if (!firstSentAt) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [firstSentAt]);

  async function send() {
    if (!canSend || inFlight.current || (sentTo && remaining > 0)) return;
    const address = (sentTo || email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setError("badEmail");
    if (signup && (!agreed || !name.trim())) return setError("acceptTerms");
    const normalizedPhone = phone.replace(/[\s()-]/g, "");
    if (signup && !/^(?:\+63|63|0)9\d{9}$/.test(normalizedPhone)) return setError("badPhone");
    setError(undefined);
    toggleBusy(true);
    try {
      if (!(await reserveEmailCode(address))) return setError("tooMany");
      const { error: authError } = await createClient().auth.signInWithOtp({
        email: address,
        options: {
          shouldCreateUser: signup,
          captchaToken: captcha || undefined,
          ...(signup ? { data: { full_name: name.trim(), phone: normalizedPhone } } : {}),
        },
      });
      if (authError) {
        if (authError.status === 429) return setError("tooMany");
        if (authError.code === "captcha_failed") return setError("captcha");
        if (!signup && (authError.code === "otp_disabled" || authError.code === "user_not_found" || authError.code === "signup_disabled")) return setError("noAccount");
        return setError("emailUnavailable");
      }
      const issued = Date.now();
      setNow(issued);
      setSentAt(issued);
      setFirstSentAt(firstSentAt || issued);
      setSentTo(address);
    } catch {
      setError("unavailable");
    } finally {
      turnstile.current?.reset();
      toggleBusy(false);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (offline || inFlight.current || token.length !== emailCodeLength) return;
    toggleBusy(true);
    setError(undefined);
    try {
      const { data, error: authError } = await createClient().auth.verifyOtp({ email: sentTo, token, type: "email" });
      if (authError) {
        if (authError.status === 429) return setError("tooMany");
        if (isAuthApiError(authError) && authError.code === "otp_expired") {
          return setError(Date.now() - sentAt >= emailCodeWindowMs || /^token (has )?expired$/i.test(authError.message) ? "expiredCode" : "wrongCode");
        }
        return setError(authError.status === 400 || authError.status === 403 || authError.status === 422 ? "wrongCode" : "unavailable");
      }
      if (!data.session || data.user?.email?.toLowerCase() !== sentTo) return setError("unavailable");
      await onVerified();
    } catch {
      setError("unavailable");
    } finally {
      toggleBusy(false);
    }
  }

  const status = <>
    {offline && <p role="status" className={authAlert}>{copy.offline}</p>}
    {error && <p role="alert" className={authAlert}>{error === "badPhone" ? "Enter a valid Philippine mobile number, like 09XX XXX XXXX." : copy[error]}</p>}
  </>;
  const securityCheck = configured && captchaEnabled && <TurnstileBox ref={turnstile} id={`otp-captcha-${id}`} onTokenChange={setCaptcha} disabled={busy} />;
  const actions = "bg-white py-2 pb-[max(8px,env(safe-area-inset-bottom))] sm:static [@media(min-height:600px)]:sticky bottom-0 group-has-[input:focus]:static";
  if (!sentTo) return <form className="group space-y-4" onSubmit={event => { event.preventDefault(); void send(); }} aria-busy={busy}>
    <h1 className={authTitle}>{copy.codeTitle}</h1>
    <p>{signup ? copy.signupCodeSubtitle : copy.codeSubtitle}</p>
    {status}
    {signup && <label className="block font-semibold">{copy.name}<input className={authInput} value={name} onChange={event => setName(event.target.value)} required maxLength={100} autoComplete="name" disabled={busy} /></label>}
    {signup && <label className="block font-semibold">{copy.mobile}<input className={authInput} type="tel" inputMode="tel" autoComplete="tel" placeholder="09XX XXX XXXX" value={phone} onChange={event => setPhone(event.target.value)} required maxLength={20} disabled={busy} /></label>}
    <label className="block font-semibold">{copy.email}<input className={authInput} type="email" required autoComplete="email" maxLength={254} readOnly={lockedEmail} value={email} onChange={event => setEmail(event.target.value)} disabled={busy} /></label>
    {signup && <AuthTerms language={language} agreed={agreed} onChange={setAgreed} />}
    {securityCheck}
    <div className={actions}>
      <button className={authButton} disabled={!canSend}>{busy && <AuthSpinner />}{offline ? copy.needsInternet : busy ? copy.busy : copy.sendCode}</button>
      <p className="pt-2 text-center text-[#5B6F89]">{signup ? copy.signupDocumentNote : copy.neverShare}</p>
    </div>
  </form>;

  return <form className="group space-y-4" onSubmit={verify} aria-busy={busy}>
    <h1 className={authTitle}>{copy.enterCode}</h1>
    <p className="break-words">{copy.sent(sentTo)}</p>
    {status}
    <label className="relative grid grid-cols-6 gap-1.5 sm:gap-2">
      <span className="sr-only">{copy.enterCode}</span>
      <input ref={codeInput} type="text" inputMode="numeric" autoComplete="one-time-code" spellCheck={false}
        value={token} onChange={event => setToken(normalizeEmailCode(event.target.value))}
        onPaste={event => { event.preventDefault(); setToken(normalizeEmailCode(event.clipboardData.getData("text"))); }}
        readOnly={busy} className="peer absolute inset-0 h-full w-full rounded-xl text-transparent caret-transparent opacity-0" />
      {Array.from({ length: emailCodeLength }, (_, index) => <span key={index} aria-hidden="true"
        className={`pointer-events-none grid h-[68px] min-w-0 place-items-center rounded-xl border border-[#AFC5DC] bg-[#F3F9FF] text-2xl font-semibold ${index === Math.min(token.length, emailCodeLength - 1) ? "peer-focus:ring-2 peer-focus:ring-[#0A47B1]" : ""}`}>{token[index]}</span>)}
    </label>
    <p>{copy.spam}</p>
    {now - firstSentAt >= 60000 && <p role="status" className={authAlert}>{copy.noEmail}</p>}
    {remaining > 0
      ? <p>{copy.resendIn(`0:${String(remaining).padStart(2, "0")}`)}</p>
      : <>{securityCheck}<button type="button" className={authLink} disabled={!canSend} onClick={() => void send()}>{busy && <AuthSpinner />}{copy.resend}</button></>}
    {!lockedEmail && <div><button type="button" className={authLink} disabled={busy} onClick={() => {
      setToken(""); setSentTo(""); setFirstSentAt(0); setSentAt(0); setError(undefined); setCaptcha("");
    }}>{copy.changeEmail}</button></div>}
    <div className={actions}>
      <button className={authButton} disabled={busy || offline || token.length !== emailCodeLength}>{busy && <AuthSpinner />}{offline ? copy.needsInternet : busy ? copy.busy : copy.continue}</button>
    </div>
  </form>;
}
