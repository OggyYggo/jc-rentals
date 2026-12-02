"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { isAuthApiError, isAuthRetryableFetchError } from "@supabase/supabase-js";
import { TurnstileBox, type TurnstileBoxHandle } from "@/components/turnstile/TurnstileBox";
import { PasswordField } from "@/components/auth/password-field";
import { PasswordUpdateForm } from "@/components/auth/password-update-form";
import { EmailCodeForm } from "@/components/auth/email-code-form";
import { AuthHelp, AuthSpinner, AuthTerms, SlowAuthStatus, authAlert, authButton, authCard, authInput, authLink, authSecondaryButton, authTitle } from "@/components/auth/shared";
import { LanguageToggle, useOnboardingLanguage } from "@/components/onboarding/shared";
import { authCopy } from "@/lib/onboarding/content";
import { validatePassword, type PasswordRule } from "@/lib/auth/password-policy";
import { agentAcceptPath } from "@/lib/agents/model";
import { staffAcceptPath } from "@/lib/staff/content";
import { accountReturnPath, defaultCustomerDestination, googleNextCookie, googleOwnerCookie, pickupReturnPath } from "@/lib/auth/google-redirect";
import { createClient } from "@/lib/supabase/client";
import { useConnectionStatus } from "@/lib/connection/provider";

type Invite = { email: string; name: string; business?: string; kind?: "agent" | "staff" | "owner"; ownerUserId?: string };
type Method = "choose" | "code" | "password";
type Issue = PasswordRule | "mismatch" | "acceptTerms" | "tooMany" | "needsConfirmation" | "captcha" | "example"
  | "badEmail" | "duplicate" | "emailUnavailable" | "badLogin" | "unavailable" | "googleError";
type Message = "resetSent" | "invitedConfirm" | "confirmed" | "confirmationSent";

function masked(email: string) {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}•••@${domain}`;
}

export function AuthForm({ mode, configured, next = defaultCustomerDestination, authNotice, initialMethod = "choose", invitedAccount }: {
  mode: "login" | "signup"; configured: boolean; next?: string;
  authNotice?: string; initialMethod?: Method; invitedAccount?: Invite;
}) {
  const language = useOnboardingLanguage();
  const copy = authCopy[language];
  const offline = useConnectionStatus() === "offline";
  const owner = invitedAccount?.kind === "owner";
  const signup = mode === "signup";
  const [method, setMethod] = useState<Method>(initialMethod);
  const [enteredEmail, setEmail] = useState("");
  const email = invitedAccount?.email ?? enteredEmail;
  const [name, setName] = useState(invitedAccount?.name ?? "");
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Issue>();
  const [message, setMessage] = useState<Message>();
  const [notice, setNotice] = useState(authNotice);
  const [forgot, setForgot] = useState(false);
  const [canResend, setCanResend] = useState(false);
  const [captcha, setCaptcha] = useState("");
  const turnstile = useRef<TurnstileBoxHandle>(null);
  const inFlight = useRef(false);
  const captchaEnabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const captchaPending = captchaEnabled && !captcha;
  const identity = { email, fullName: name };
  const failures = signup ? validatePassword(password, identity) : [];
  const invitePath = agentAcceptPath(next) ?? staffAcceptPath(next);
  const signupNext = staffAcceptPath(next) ? encodeURIComponent(next) : "/account/welcome";
  const errorText = error === "length" ? `${copy.rules.length} ${copy.example}`
    : error === "bytes" || error === "common" || error === "personal" ? copy.rules[error] : error ? copy[error] : "";
  const noticeText = notice === "wrong" && invitedAccount ? copy.wrongInvite(masked(invitedAccount.email))
    : notice === "wrong_owner" ? copy.ownerEmailMismatch
    : notice === "auth_cancelled" ? copy.googleCancelled : notice ? copy.googleError : "";

  function selectMethod(value: Method) {
    setError(undefined); setMessage(undefined); setNotice(undefined); setCaptcha(""); setForgot(false); setCanResend(false);
    setMethod(value);
  }

  async function finishSignIn() {
    if (invitePath) return window.location.replace(invitePath);
    if (owner) return window.location.replace("/owner");
    const pickup = pickupReturnPath(next);
    const destination = signup ? "/account/welcome" : accountReturnPath(next);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (signup && phone.trim()) {
      const normalized = phone.replace(/[\s()-]/g, "");
      if (/^(?:\+63|63|0)9\d{9}$/.test(normalized) && user) {
        await supabase.from("profiles").update({ phone: normalized }).eq("id", user.id);
      }
    }
    if (user) {
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (profile?.role === "owner") {
        const profilePath = next === "/owner/profile" || next === "/owner/profile/password" ? next : null;
        return window.location.replace(pickup ?? profilePath ?? "/owner");
      }
      if (profile?.role === "admin") return window.location.replace(pickup ?? "/admin");
      if (destination === defaultCustomerDestination) {
        const { data: memberships } = await supabase.rpc("agent_memberships");
        if (memberships?.[0]?.active) return window.location.replace("/agent");
      }
    }
    window.location.replace(destination);
  }

  function authError(cause: unknown): Issue {
    const code = isAuthApiError(cause) ? cause.code : undefined;
    const status = isAuthApiError(cause) || isAuthRetryableFetchError(cause) ? cause.status : undefined;
    if (status === 429 || code === "over_email_send_rate_limit" || code === "over_request_rate_limit") return "tooMany";
    if (code === "email_not_confirmed") { setCanResend(true); return "needsConfirmation"; }
    if (code === "captcha_failed") return "captcha";
    if (code === "weak_password") return "example";
    if (code === "email_address_invalid") return "badEmail";
    if (code === "email_exists" || code === "user_already_exists") return "duplicate";
    if (code === "email_address_not_authorized" || (cause instanceof Error && cause.message === "Error sending confirmation email")) return "emailUnavailable";
    return !signup && status === 400 ? "badLogin" : "unavailable";
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (offline || captchaPending || inFlight.current || !configured) return;
    setError(undefined); setMessage(undefined); setNotice(undefined);
    if (signup && failures.length) return setError(failures[0]);
    if (signup && password !== confirm) return setError("mismatch");
    if (signup && (!agreed || !name.trim())) return setError("acceptTerms");
    if (signup && !/^(?:\+63|63|0)9\d{9}$/.test(phone.replace(/[\s()-]/g, ""))) return setError("acceptTerms");
    inFlight.current = true;
    setBusy(true);
    try {
      const supabase = createClient();
      const address = email.trim().toLowerCase();
      if (forgot) {
        const { error: cause } = await supabase.auth.resetPasswordForEmail(address, {
          captchaToken: captcha || undefined,
          redirectTo: `${window.location.origin}/auth/confirm?next=/auth/reset-password`,
        });
        if (cause) throw cause;
        setMessage("resetSent");
        setForgot(false);
      } else if (signup) {
        const { data, error: cause } = await supabase.auth.signUp({
          email: address, password, options: {
          data: { full_name: name.trim(), phone: phone.replace(/[\s()-]/g, "") }, captchaToken: captcha || undefined,
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${signupNext}`,
          },
        });
        if (cause) throw cause;
        if (!data.session) {
          setMessage(invitedAccount ? "invitedConfirm" : "confirmed");
          setCanResend(true);
          return;
        }
        await finishSignIn();
      } else {
        const { error: cause } = await supabase.auth.signInWithPassword({ email: address, password, options: { captchaToken: captcha || undefined } });
        if (cause) throw cause;
        await finishSignIn();
      }
    } catch (cause) {
      setError(authError(cause));
    } finally {
      turnstile.current?.reset();
      setBusy(false);
      inFlight.current = false;
    }
  }

  async function resend() {
    if (offline || captchaPending || inFlight.current || !email.trim()) return;
    inFlight.current = true;
    setBusy(true); setError(undefined); setMessage(undefined);
    try {
      const { error: cause } = await createClient().auth.resend({ type: "signup", email: email.trim(), options: {
        captchaToken: captcha || undefined,
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${signupNext}`,
      } });
      if (cause) throw cause;
      setMessage("confirmationSent");
      setCanResend(false);
    } catch (cause) {
      setError(authError(cause));
    } finally {
      turnstile.current?.reset();
      setBusy(false);
      inFlight.current = false;
    }
  }

  async function google() {
    if (offline || inFlight.current || !configured) return;
    setError(undefined); setNotice(undefined); setBusy(true); inFlight.current = true;
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    const attributes = `Path=/auth/callback; SameSite=Lax${secure}`;
    const destination = owner ? "/owner/welcome" : invitePath ?? accountReturnPath(next);
    try {
      document.cookie = `${googleNextCookie}=${encodeURIComponent(destination)}; Max-Age=600; ${attributes}`;
      document.cookie = `${googleOwnerCookie}=${invitedAccount?.ownerUserId ?? ""}; Max-Age=${owner ? 600 : 0}; ${attributes}`;
      const { error: cause } = await createClient().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          ...(invitedAccount ? { queryParams: { login_hint: invitedAccount.email, prompt: "select_account" } } : {}),
        },
      });
      if (cause) throw cause;
    } catch {
      document.cookie = `${googleNextCookie}=; Max-Age=0; ${attributes}`;
      document.cookie = `${googleOwnerCookie}=; Max-Age=0; ${attributes}`;
      setError("googleError"); setBusy(false); inFlight.current = false;
    }
  }

  const otherMode = signup ? "login" : "signup";
  const otherPath = invitePath ? `${invitePath}&mode=${otherMode}` : `/${otherMode}`;
  const inviteCopy = invitedAccount?.kind === "agent" ? copy.agentInvite(invitedAccount.business ?? "")
    : invitedAccount?.kind === "staff" ? copy.staffInvite(invitedAccount.business ?? "") : copy.ownerInvite;
  const googleButton = <button type="button" className={authSecondaryButton} disabled={!configured || offline || busy} onClick={() => void google()}>{busy && method === "choose" && <AuthSpinner />}{copy.google}</button>;
  const codeButton = <button type="button" className={authButton} disabled={!configured || busy} onClick={() => selectMethod("code")}>{copy.code}</button>;

  return <section lang={language} className={authCard}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <LanguageToggle language={language} roomy />
      {method !== "choose" && <button type="button" className={authLink} onClick={() => selectMethod("choose")} disabled={busy}>{copy.back}</button>}
    </div>
    {busy && <SlowAuthStatus language={language} />}
    {!configured && <p role="status" className={authAlert}>{copy.settings}</p>}
    {offline && method !== "code" && <p role="status" className={authAlert}>{copy.offline}</p>}
    {(errorText || noticeText) && <p role="alert" className={authAlert}>{errorText || noticeText}</p>}
    {message && <p role="status" className="rounded-xl bg-[#EAF4FF] p-3">{copy[message]}</p>}
    {method === "choose" && <>
      <h1 className={authTitle}>{invitedAccount ? copy.welcome(invitedAccount.name.trim().split(/\s+/)[0]) : signup ? copy.create : copy.welcomeBack}</h1>
      {invitedAccount && <p>{inviteCopy}</p>}
      <div className="grid gap-3">
        {invitedAccount ? <>{googleButton}{codeButton}</> : <>{codeButton}{googleButton}</>}
        <p className="text-center text-[#5B6F89]">{copy.or}</p>
        <button type="button" className={invitedAccount ? authSecondaryButton : authLink} disabled={busy} onClick={() => selectMethod("password")}>{signup || owner ? copy.makePassword : copy.usePassword}</button>
      </div>
      {invitedAccount && <p className={authAlert}>{copy.inviteHint}</p>}
      {owner && <Link href="/owner" className={authLink}>{copy.ownerContinue}</Link>}
    </>}
    {method === "code" && <EmailCodeForm language={language} configured={configured} signup={signup} email={email} setEmail={setEmail}
      name={name} setName={setName} phone={phone} setPhone={setPhone} lockedEmail={Boolean(invitedAccount)} agreed={agreed} setAgreed={setAgreed} onVerified={finishSignIn} onBusy={setBusy} />}
    {method === "password" && (owner ? <PasswordUpdateForm mode="owner" embedded /> : <>
      <h1 className={authTitle}>{signup ? copy.create : copy.welcomeBack}</h1>
      <form className="space-y-4" onSubmit={submit} aria-busy={busy}>
        {signup && <label className="block font-semibold">{copy.name}<input required maxLength={100} autoComplete="name" value={name} onChange={event => setName(event.target.value)} className={authInput} disabled={busy} /></label>}
        {signup && <label className="block font-semibold">{copy.mobile}<input required type="tel" inputMode="tel" autoComplete="tel" placeholder="09XX XXX XXXX" value={phone} onChange={event => setPhone(event.target.value)} className={authInput} disabled={busy} /></label>}
        <label className="block font-semibold">{copy.email}<input required maxLength={254} type="email" autoComplete="email" readOnly={Boolean(invitedAccount)} value={email} onChange={event => setEmail(event.target.value)} className={authInput} disabled={busy} /></label>
        {!forgot && <PasswordField label={signup ? copy.makePassword : copy.password} value={password} onChange={setPassword} current={!signup}
          failures={signup ? failures : undefined} identity={identity} onSuggestion={setConfirm} disabled={busy} />}
        {signup && <PasswordField label={copy.confirm} value={confirm} onChange={setConfirm} mismatch={Boolean(confirm) && password !== confirm} disabled={busy} />}
        <div className="flex flex-wrap gap-x-4">
          {!signup && <button type="button" className={authLink} disabled={busy} onClick={() => { setForgot(!forgot); setError(undefined); setMessage(undefined); }}>{forgot ? copy.cancelReset : copy.forgot}</button>}
          <button type="button" className={authLink} disabled={busy} onClick={() => selectMethod("code")}>{copy.codeInstead}</button>
        </div>
        {signup && <AuthTerms language={language} agreed={agreed} onChange={setAgreed} />}
        {configured && captchaEnabled && <TurnstileBox ref={turnstile} id="email-auth-turnstile" onTokenChange={setCaptcha} disabled={busy} />}
        <button type="submit" className={authButton} disabled={!configured || offline || busy || captchaPending}>{busy && <AuthSpinner />}{offline ? copy.needsInternet : busy ? copy.busy : forgot ? copy.sendReset : signup ? copy.create : copy.signIn}</button>
      </form>
      {canResend && <button type="button" className={authLink} disabled={offline || busy || captchaPending || !email.trim()} onClick={() => void resend()}>{copy.resendConfirm}</button>}
    </>)}
    {!owner && <p>{signup ? copy.already : copy.newHere} <Link prefetch={invitedAccount ? false : undefined} href={otherPath} className={authLink}>{signup ? copy.signIn : copy.create}</Link></p>}
    <AuthHelp language={language} />
  </section>;
}
