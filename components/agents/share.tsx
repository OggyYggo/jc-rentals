"use client";

import { useState } from "react";
import { Copy, MessageCircle } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { AgentDialogPanel } from "./dialog";
import { staffAction, staffPrimary } from "@/components/staff/shared";
import { agentVehicleLink, type AgentVehicle } from "@/lib/agents/model";
import { paymentPeso } from "@/lib/payment-format";

export function ShareAgentVehicle({ vehicle, agentId, amount, open, onOpenChange }: {
  vehicle: AgentVehicle; agentId: string; amount?: number; open?: boolean; onOpenChange?: (open: boolean) => void;
}) {
  const [message, setMessage] = useState("");
  const rate = Number(vehicle.owner_rate) + (amount ?? Number(vehicle.markup));
  const path = agentVehicleLink(vehicle,agentId);
  const url = typeof window === "undefined" ? path : new URL(path,window.location.origin).href;
  const text = `${vehicle.vehicle}, ${paymentPeso(rate)} per day. Book here: ${url}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Link and message copied.");
    } catch {
      setMessage("Select and copy the message above.");
    }
  }

  async function messenger() {
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title: vehicle.vehicle, text: text.split(" Book here:")[0], url }); }
      catch (error) { if (!(error instanceof Error && error.name === "AbortError")) setMessage("Sharing is unavailable. Copy the message to send it."); }
      return;
    }
    await copy();
    window.location.href = `fb-messenger://share/?link=${encodeURIComponent(url)}`;
  }

  return <Dialog.Root open={open} onOpenChange={value => { setMessage(""); onOpenChange?.(value); }}>
    {open === undefined && <Dialog.Trigger className={staffAction} aria-label={`Share ${vehicle.vehicle}`}>Share</Dialog.Trigger>}
    <AgentDialogPanel>
      <Dialog.Title className="font-heading text-xl font-bold">Share vehicle</Dialog.Title>
      <Dialog.Description className="my-3 text-sm text-[#5B6F89]">Send this link so the customer sees your price.</Dialog.Description>
      <p className="my-3 text-sm text-[#5B6F89]">If you change your markup, refresh the preview in <a href="https://developers.facebook.com/tools/debug/" target="_blank" rel="noreferrer" className="font-semibold text-[#0A47B1] underline">Facebook&apos;s Sharing Debugger</a>.</p>
      <p className="break-all rounded-xl bg-[#F3F9FF] p-3 text-sm">{text}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => void copy()} className={`${staffPrimary} gap-2`}><Copy size={16} aria-hidden />Copy</button>
        <button type="button" onClick={() => void messenger()} className={`${staffAction} gap-2`}><MessageCircle size={16} aria-hidden />Messenger</button>
        <Dialog.Close className={staffAction}>Close</Dialog.Close>
      </div>
      {message && <p className="mt-3 text-sm text-[#0A3D91]" role="status">{message}</p>}
    </AgentDialogPanel>
  </Dialog.Root>;
}
