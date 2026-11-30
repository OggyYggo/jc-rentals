"use client";

import type { ComponentProps } from "react";
import { DialogPanel } from "@/components/ui/dialog";

export function AgentDialogPanel({ className = "", ...props }: ComponentProps<typeof DialogPanel>) {
  return <DialogPanel {...props} className={`font-body max-sm:inset-x-0! max-sm:top-auto! max-sm:bottom-0 max-sm:w-full! max-sm:translate-x-0! max-sm:translate-y-0! max-sm:rounded-b-none! max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] ${className}`} />;
}
