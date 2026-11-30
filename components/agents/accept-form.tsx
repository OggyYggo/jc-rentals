"use client";

import { useActionState } from "react";
import { useConnectionStatus } from "@/lib/connection/provider";
import { Spinner } from "@/components/loading/Spinner";
import { staffPrimary } from "@/components/staff/shared";

export function AcceptAgentForm({ action }: { action: () => Promise<{ error: string }> }) {
  const offline = useConnectionStatus() === "offline";
  const [state,submit,pending] = useActionState(action,{ error:"" });
  return <form action={submit} className="space-y-2" aria-busy={pending}>
    {state.error && <p className="text-[#A12A2A]" role="alert">{state.error}</p>}
    <button type="submit" className={`${staffPrimary} gap-2`} disabled={offline || pending}>{pending && <Spinner className="size-4" />} Accept invitation</button>
  </form>;
}
