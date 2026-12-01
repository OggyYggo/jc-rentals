"use client";

import { useActionState } from "react";
import { useConnectionStatus } from "@/lib/connection/provider";
import { AuthSpinner, authAlert, authButton } from "@/components/auth/shared";
import { useOnboardingLanguage } from "@/components/onboarding/shared";
import { authCopy } from "@/lib/onboarding/content";

export function AcceptAgentForm({ action }: { action: () => Promise<{ error: string }> }) {
  const offline = useConnectionStatus() === "offline";
  const language = useOnboardingLanguage();
  const copy = authCopy[language];
  const [state,submit,pending] = useActionState(action,{ error:"" });
  return <form action={submit} className="space-y-2" aria-busy={pending}>
    {state.error && <p className={authAlert} role="alert">{language === "en" ? state.error : copy.acceptFailed}</p>}
    {offline && <p role="status" className={authAlert}>{copy.offline}</p>}
    <button type="submit" className={authButton} disabled={offline || pending}>{pending && <AuthSpinner />}{pending ? copy.busy : copy.acceptInvite}</button>
  </form>;
}
