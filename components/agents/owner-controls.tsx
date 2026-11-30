"use client";

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useConnectionStatus } from "@/lib/connection/provider";
import { Dialog } from "@/components/ui/dialog";
import { AgentDialogPanel } from "./dialog";
import { Spinner } from "@/components/loading/Spinner";
import { StaffRules, staffAction, staffInput, staffPrimary } from "@/components/staff/shared";
import { inviteAgent, markAgentPaid, removeAgent, resendAgent, setAgentCap } from "@/lib/agents/actions";
import { MAX_MARKUP, type Agent, type AgentBooking } from "@/lib/agents/model";
import { paymentPeso } from "@/lib/payment-format";

type Result = { error?: string; message?: string };
type Action = (data: FormData) => Promise<Result>;

export function AgentActionForm({ action, children, label, cancel }: {
  action: Action; children?: ReactNode; label: string; cancel?: boolean;
}) {
  const offline = useConnectionStatus() === "offline";
  const [result,setResult] = useState<Result>({});
  const [pending,startTransition] = useTransition();
  const submitting = useRef(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (offline || submitting.current) return;
    const data = new FormData(event.currentTarget);
    submitting.current = true;
    setResult({});
    startTransition(async () => {
      try { setResult(await action(data)); }
      catch { setResult({ error: "We couldn’t confirm this change. Check the current status before trying again." }); }
      finally { submitting.current = false; }
    });
  }

  return <form onSubmit={submit} className="space-y-3" aria-busy={pending}>
    <fieldset disabled={pending} className="min-w-0 space-y-3">{children}</fieldset>
    {result.error && <p role="alert" className="text-sm text-[#A12A2A]">{result.error}</p>}
    {result.message && <p role="status" className="text-sm text-[#12703A]">{result.message}</p>}
    <div className="flex flex-wrap justify-end gap-2">
      {cancel && <Dialog.Close type="button" className={staffAction}>{result.message ? "Close" : "Cancel"}</Dialog.Close>}
      {!result.message || !cancel ? <button type="submit" disabled={offline || pending} className={`${staffPrimary} gap-2`}>{pending && <Spinner className="size-4" />} {label}</button> : null}
    </div>
  </form>;
}

const capValue = (data: FormData) => {
  const value = String(data.get("cap") ?? "").trim();
  return value === "" ? null : Number(value);
};

function CapField({ value }: { value?: number | null }) {
  return <label className="block text-sm font-semibold">Highest markup per day (₱)
    <input className={staffInput} name="cap" type="number" min="0" max={MAX_MARKUP} step="0.01" defaultValue={value ?? ""} placeholder="No limit" />
  </label>;
}

export function InviteAgentControl() {
  return <Dialog.Root>
    <Dialog.Trigger className={staffPrimary}>Add</Dialog.Trigger>
    <AgentDialogPanel>
      <Dialog.Title className="font-heading text-xl font-bold">Invite an agent</Dialog.Title>
      <Dialog.Description className="mb-4 mt-2 text-sm text-[#5B6F89]">We’ll email an invitation that expires in 7 days.</Dialog.Description>
      <AgentActionForm label="Send invitation" cancel action={data => inviteAgent(String(data.get("name")), String(data.get("email")), capValue(data))}>
        <label className="block text-sm font-semibold">Name<input name="name" className={staffInput} maxLength={100} required /></label>
        <label className="block text-sm font-semibold">Email<input name="email" className={staffInput} type="email" maxLength={254} required /></label>
        <CapField />
        <div className="space-y-3 rounded-xl bg-[#F3F9FF] p-3">
          <StaffRules items={["See your vehicles and prices", "Set their own markup and share links", "See their own booking references and earnings"]} />
          <StaffRules restricted items={["Change your vehicles, prices or availability", "See credits, payments or customer documents"]} />
        </div>
      </AgentActionForm>
    </AgentDialogPanel>
  </Dialog.Root>;
}

export function AgentSettings({ agent }: { agent: Agent }) {
  if (agent.status === "removed") return null;
  return <div className="space-y-4">
    <AgentActionForm key={agent.max_markup_per_day} label="Save cap" action={data => setAgentCap(agent.id, capValue(data))}>
      <CapField value={agent.max_markup_per_day} />
      <p className="text-sm text-[#5B6F89]">A lower cap applies to future bookings. Existing bookings keep their amounts.</p>
    </AgentActionForm>
    {agent.status === "invited" && <AgentActionForm label="Resend invitation" action={() => resendAgent(agent.id)} />}
    <Dialog.Root>
      <Dialog.Trigger className={`${staffAction} text-[#A12A2A]!`}>{agent.status === "invited" ? "Cancel invitation" : "Remove agent"}</Dialog.Trigger>
      <AgentDialogPanel>
        <Dialog.Title className="font-heading text-xl font-bold">{agent.status === "invited" ? "Cancel invitation?" : "Remove this agent?"}</Dialog.Title>
        <Dialog.Description className="my-3 text-sm text-[#5B6F89]">Their links will show your regular prices. Existing bookings and earnings will stay on record.</Dialog.Description>
        <AgentActionForm label="Yes, remove" cancel action={() => removeAgent(agent.id)} />
      </AgentDialogPanel>
    </Dialog.Root>
  </div>;
}

export function PayAgentControl({ agent, bookings, single }: { agent: Agent; bookings: AgentBooking[]; single?: boolean }) {
  if (!bookings.length) return null;
  const amount = bookings.reduce((sum, row) => sum + Number(row.amount), 0);
  const label = `Mark ${paymentPeso(amount)} as paid`;
  return <Dialog.Root>
    <Dialog.Trigger className={single ? staffAction : staffPrimary}>{label}</Dialog.Trigger>
    <AgentDialogPanel>
      <Dialog.Title className="font-heading text-xl font-bold">{label}?</Dialog.Title>
      <Dialog.Description className="my-3 text-sm text-[#5B6F89]">Only mark this after you paid {agent.name}. This updates {bookings.length === 1 ? "one booking" : `${bookings.length} bookings`}.</Dialog.Description>
      <AgentActionForm label="Yes, mark as paid" cancel action={() => markAgentPaid(agent.id, bookings.map(row => row.id))} />
    </AgentDialogPanel>
  </Dialog.Root>;
}
