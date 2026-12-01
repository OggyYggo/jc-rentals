"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { bookingIdPattern } from "@/lib/pickup/model";
import { staffError } from "@/lib/staff/content";
import { AuthSpinner, authAlert, authButton } from "@/components/auth/shared";
import { useOnboardingLanguage } from "@/components/onboarding/shared";
import { authCopy } from "@/lib/onboarding/content";
import { useConnectionStatus } from "@/lib/connection/provider";

export function AcceptStaffButton({ token }: { token: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const language = useOnboardingLanguage();
  const copy = authCopy[language];
  const offline = useConnectionStatus() === "offline";
  return <div className="mt-4 space-y-2">
    {offline && <p role="status" className={authAlert}>{copy.offline}</p>}
    <button className={authButton} type="button" disabled={busy || offline} onClick={async () => {
      setBusy(true); setError("");
      try {
        const { data, error } = await createClient().rpc("staff_accept_invite", { p_token:token });
        if (error || typeof data !== "string" || !bookingIdPattern.test(data)) setError(staffError(error?.message ?? ""));
        else window.location.replace(`/staff?business=${data}`);
      } catch { setError("Could not accept this invitation. Try again."); }
      finally { setBusy(false); }
    }}>{busy && <AuthSpinner />}{busy ? copy.busy : copy.acceptInvite}</button>
    {error && <p role="alert" className={authAlert}>{language === "en" ? error : copy.acceptFailed}</p>}
  </div>;
}
