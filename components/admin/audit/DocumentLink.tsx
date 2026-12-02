"use client";

import { useTransition, type ReactNode } from "react";
import { logDocumentView } from "@/lib/audit/actions";
import { toastError } from "@/lib/alerts/toast";

export function DocumentLink({ entity, id, kind, children, disabled, label }: {
  entity: "customer" | "application";
  id: string;
  kind: "license" | "id" | "registration" | "selfie";
  children: ReactNode;
  disabled?: boolean;
  label?: string;
}) {
  const [pending, startTransition] = useTransition();
  return <button type="button" aria-label={label} disabled={pending || disabled} className={`text-blue-800 underline disabled:text-slate-500 ${label ? "min-h-11 min-w-11 rounded-lg focus-visible:outline-2 focus-visible:outline-[#0A47B1]" : ""}`}
    onClick={() => startTransition(async () => {
      try {
        const result = await logDocumentView(entity, id, kind);
        if ("error" in result) throw new Error(result.error);
        window.location.assign(result.signedUrl);
      } catch (error) {
        await toastError(error);
      }
    })}>{pending ? "Opening…" : children}</button>;
}
