"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toastSuccess } from "@/lib/alerts/toast";
import { createClient } from "@/lib/supabase/client";

import { PasswordField } from "./password-field";
import { validatePassword, type PasswordIdentity } from "@/lib/auth/password-policy";
import { authCopy } from "@/lib/onboarding/content";
import { LanguageToggle, useOnboardingLanguage } from "@/components/onboarding/shared";
import { AuthHelp, AuthSpinner, SlowAuthStatus, authAlert, authButton, authCard, authLink, authTitle } from "./shared";
import { useConnectionStatus } from "@/lib/connection/provider";

export function PasswordUpdateForm({ mode, embedded, hasPassword }: { mode: "owner" | "owner-profile" | "customer-profile" | "reset"; embedded?: boolean; hasPassword?: boolean }) {
  const router = useRouter();
  const language = useOnboardingLanguage();
  const copy = authCopy[language];
  const offline = useConnectionStatus() === "offline";
  const [identity, setIdentity] = useState<PasswordIdentity>();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const title = mode === "customer-profile"
    ? language === "ceb" ? "Dugang o usba ang password" : "Add or change a password"
    : mode === "owner-profile"
    ? hasPassword === false ? copy.makePassword : language === "ceb" ? "Usba ang password" : "Change password"
    : mode === "owner" ? copy.makePassword : copy.newPassword;
  const failures = validatePassword(password, identity);
  const [error, setError] = useState<keyof typeof copy.rules | "linkExpired" | "mismatch" | "saveFailed" | "example">();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      const client = createClient();
      const { data, error: authError } = await client.auth.getUser();
      if (!active) return;
      if (authError || !data.user) setError("linkExpired");
      else {
        const metadata = data.user.user_metadata;
        const fullName = typeof metadata.full_name === "string" ? metadata.full_name : typeof metadata.name === "string" ? metadata.name : undefined;
        const { data: profile } = await client.from("profiles").select("full_name").eq("id", data.user.id).maybeSingle();
        if (active) setIdentity({ email: data.user.email, fullName: profile?.full_name || fullName });
      }
    }).catch(() => {
      if (active) setError("linkExpired");
    });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!identity || busy || saved || offline) return;
    setError(undefined);
    if (failures.length) return setError(failures[0]);
    if (password !== confirm) return setError("mismatch");
    setBusy(true);
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError) return setError(updateError.code === "weak_password"
        ? "example"
        : "saveFailed");
    } catch {
      return setError("saveFailed");
    } finally {
      setBusy(false);
    }
    setSaved(true);
    if (mode === "owner") {
      router.replace("/owner");
      router.refresh();
    } else if (mode === "owner-profile") {
      void toastSuccess(language === "en" ? "Password changed" : copy.saved);
    } else if (mode === "customer-profile") {
      void toastSuccess(language === "en" ? "Password saved" : copy.saved);
    } else {
      window.setTimeout(() => router.replace("/login?password=updated"), 900);
    }
  }

  return <form onSubmit={submit} className={embedded ? "space-y-4" : authCard} lang={language} aria-busy={busy}>
    {!embedded && <LanguageToggle language={language} roomy />}
    <h1 className={authTitle}>{title}</h1>
    {offline && <p role="status" className={authAlert}>{copy.offline}</p>}
    {busy && <SlowAuthStatus language={language} />}
    {error && <p role="alert" className={authAlert}>{error === "length" ? `${copy.rules.length} ${copy.example}`
      : error === "linkExpired" || error === "mismatch" || error === "saveFailed" || error === "example" ? copy[error] : copy.rules[error]}</p>}
    {saved && <p role="status" className="rounded-lg bg-[#E3F7EA] p-3 text-[#12703A]">{mode === "owner-profile" && language === "en" ? "Password changed" : copy.saved}</p>}
    <PasswordField label={copy.newPassword} value={password} onChange={setPassword} failures={failures} identity={identity} onSuggestion={setConfirm} disabled={!identity || busy || saved} />
    <PasswordField label={copy.confirm} value={confirm} onChange={setConfirm} mismatch={Boolean(confirm) && password !== confirm} disabled={!identity || busy || saved} />
    <button className={authButton} disabled={!identity || offline || busy || saved}>{busy && <AuthSpinner />}{offline ? copy.needsInternet : busy ? copy.busy : copy.update}</button>
    {!embedded && <><Link href={mode === "owner-profile" ? "/login?method=code&next=/owner/profile/password" : "/login?method=code"} className={authLink}>{mode === "owner-profile" && language === "en" ? "Forgot it? Email me a code instead" : copy.codeInstead}</Link><AuthHelp language={language} /></>}
  </form>;
}
