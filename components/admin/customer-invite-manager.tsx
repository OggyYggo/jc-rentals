"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, UserRound, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";
import { mobileAction, mobilePrimaryAction } from "@/components/admin/ui";
import { SubmitButton } from "@/components/loading/SubmitButton";
import { CopyButton } from "@/components/ui/CopyButton";
import { useConnectionStatus } from "@/lib/connection/provider";
import { inviteInput, type InviteChannel, type InviteResult, type InviteRow } from "@/lib/customer-invites";
import { cancelCustomerInvite, createCustomerInvite, resendCustomerInvite } from "@/app/admin/customers/invite-actions";

const primary = mobilePrimaryAction;
const field = "mt-1 block min-h-11 w-full rounded-xl border border-[#D6E6F7] bg-white px-3 text-base focus-visible:outline-2 focus-visible:outline-[#0A47B1]";
const month = new Intl.DateTimeFormat("en-PH", { month: "short", year: "numeric", timeZone: "Asia/Manila" });
const localDay = new Intl.DateTimeFormat("en-CA", { dateStyle: "short", timeZone: "Asia/Manila" });
const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function InviteDialog({ open, onClose, initial, focus }: {
  open: boolean; onClose: () => void; initial?: InviteRow; focus: React.RefObject<HTMLButtonElement | null>;
}) {
  const router = useRouter();
  const [values, setValues] = useState({ name: "", email: "", phone: "", channel: initial?.channel ?? "email" as InviteChannel });
  const [result, setResult] = useState<InviteResult>();
  const [pendingId, setPendingId] = useState(initial?.id);
  const [busy, transition] = useTransition();
  const inFlight = useRef(false);
  const offline = useConnectionStatus() === "offline";
  const valid = inviteInput.safeParse({ ...values, phone: "" }).success;
  const success = result?.kind === "sent" || result?.kind === "link";

  function send() {
    if (inFlight.current || offline || (!pendingId && !valid)) return;
    inFlight.current = true;
    transition(async () => {
      try {
        const next = pendingId ? await resendCustomerInvite(pendingId, values.channel) : await createCustomerInvite(values);
        setResult(next);
        if ((next.kind === "pending" || next.kind === "error") && next.id) setPendingId(next.id);
        if (next.kind === "sent" || next.kind === "link") router.refresh();
      } catch {
        setResult({ kind: "error", error: "We couldn’t deliver the invitation. Check your connection and try again." });
      } finally {
        inFlight.current = false;
      }
    });
  }

  function reset() {
    setResult(undefined);
    setPendingId(undefined);
    setValues({ name: "", email: "", phone: "", channel: "email" });
  }

  return <Dialog.Root open={open} onOpenChange={next => { if (!next && !busy) onClose(); }}>
    <ResponsiveSheet finalFocus={focus} desktopFrom="lg"
      className="max-lg:inset-0 max-lg:min-h-[100dvh] max-lg:rounded-none max-lg:p-5 max-lg:pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between gap-3">
        <Dialog.Close disabled={busy} className={`${mobileAction} lg:hidden`}><ChevronLeft size={17} aria-hidden/> Customers</Dialog.Close>
        <Dialog.Close disabled={busy} aria-label="Close invite" className={`${mobileAction} ml-auto size-11 max-lg:hidden!`}><X size={18} aria-hidden/></Dialog.Close>
      </div>
      <Dialog.Title className="mt-4 font-heading text-2xl font-bold">{result?.kind === "sent" ? "Invite sent" : result?.kind === "link" ? "Invitation link" : initial && pendingId ? "Resend invitation" : "Invite a customer"}</Dialog.Title>
      {!success && <Dialog.Description className="mt-1 text-sm text-[#5B6F89]">They set their own password and upload their own documents.</Dialog.Description>}
      {result?.kind === "sent" && <div className="mt-4 space-y-4">
        <div className="flex items-center gap-2 rounded-xl bg-[#E3F7EA] p-3 text-[#12703A]"><Check size={20} aria-hidden/>
          <p className="min-w-0 break-all">We emailed {result.email}. The link works once and expires within 7 days.</p></div>
        <dl className="space-y-2 rounded-xl border border-[#E3EEF9] p-4 text-sm">
          <div><dt className="text-[#5B6F89]">Customer</dt><dd>{result.name}</dd></div>
          <div><dt className="text-[#5B6F89]">Status</dt><dd>Invited</dd></div>
          <div><dt className="text-[#5B6F89]">Sent by</dt><dd>{result.sentBy}</dd></div>
        </dl>
        <div className="flex flex-wrap gap-2"><button type="button" className={mobileAction} onClick={reset}>Invite another</button><button type="button" className={primary} onClick={onClose}>Done</button></div>
      </div>}
      {result?.kind === "link" && <InviteLink name={result.name} link={result.link} reset={reset} close={onClose}/>}
      {!success && <form className="mt-4 space-y-3" noValidate onSubmit={event => { event.preventDefault(); send(); }}>
        {initial && pendingId ? <p className="break-all rounded-xl bg-[#F3F9FF] p-3">{initial.full_name} · {initial.email}</p> : <>
          <label className="block font-semibold">Full name<input required autoComplete="name" maxLength={80} value={values.name} disabled={busy} onChange={e => setValues({ ...values, name: e.target.value })} className={field}/></label>
          <label className="block font-semibold">Email<input required type="email" autoComplete="email" maxLength={120} value={values.email} disabled={busy} onChange={e => {
            setValues({ ...values, email: e.target.value }); setPendingId(undefined); setResult(undefined);
          }} className={field}/></label>
          <label className="block font-semibold">Mobile number <span className="font-normal text-[#5B6F89]">(optional)</span><input type="tel" autoComplete="tel" maxLength={40} value={values.phone} disabled={busy} onChange={e => setValues({ ...values, phone: e.target.value })} className={field}/></label>
        </>}
        <div role="group" aria-label="Delivery method" className="grid grid-cols-2 gap-1 rounded-xl bg-[#EAF4FF] p-1">
          {(["email","link"] as const).map(channel => <button key={channel} type="button" disabled={busy} aria-pressed={values.channel === channel}
            className={`${mobileAction} border-transparent aria-pressed:border-[#D6E6F7] aria-pressed:bg-white`}
            onClick={() => setValues({ ...values, channel })}>{channel === "email" ? "Send email" : "Copy link"}</button>)}
        </div>
        {result?.kind === "error" && <p role="alert" className="rounded-xl bg-[#FDE8E8] p-3 text-[#A12A2A]">{result.error}</p>}
        {result?.kind === "pending" && <p role="status" className="rounded-xl bg-[#FFF2D6] p-3 text-[#8A5A00]">This email already has a pending invitation.</p>}
        {result?.kind === "other_account" && <p role="alert" className="rounded-xl bg-[#FDE8E8] p-3 text-[#A12A2A]">This email belongs to another kind of account.</p>}
        {result?.kind === "customer" && <div role="alert" className="space-y-2 rounded-xl bg-[#FDE8E8] p-3 text-[#A12A2A]">
          <p className="font-semibold">This email already has an account</p>
          <p>{result.name || "Customer"} · Joined {month.format(new Date(result.joined))} · {result.bookings} bookings</p>
          <Link href={`/admin/customers?record=${result.id}#record-${result.id}`} className={`${mobileAction} bg-white`} onClick={onClose}>Open customer</Link>
        </div>}
        <SubmitButton unstyled busy={busy} disabled={offline || (!pendingId && !valid) || result?.kind === "customer" || result?.kind === "other_account"}
          pendingText="Preparing invite…" type="submit" className={`${primary} w-full`}>{pendingId ? "Resend" : values.channel === "email" ? "Send invite" : "Create link"}</SubmitButton>
      </form>}
    </ResponsiveSheet>
  </Dialog.Root>;
}

function InviteLink({ name, link, close, reset }: { name: string; link: string; close: () => void; reset: () => void }) {
  const [share, setShare] = useState("");
  const [canShare] = useState(() => typeof navigator !== "undefined" && typeof navigator.share === "function");
  const first = name.split(/\s+/)[0];
  return <div className="mt-4 space-y-3">
    <p role="status" className="rounded-xl bg-[#FFF2D6] p-3 text-[#8A5A00]">Anyone with this link can open {first}’s account setup. Send it only to {first}. It works once and expires within 7 days.</p>
    <label className="block font-semibold">One-time link<input readOnly value={link} className={field} onFocus={event => event.currentTarget.select()}/></label>
    <div className="flex flex-wrap gap-2">
      <span className="[&_button]:min-h-11 [&_button]:text-sm"><CopyButton label="Copy link" value={link} mobileTouch/></span>
      {canShare && <button type="button" className={mobileAction} onClick={async () => {
        setShare("");
        try { await navigator.share({ title: "Kuyog Bohol invitation", url: link }); }
        catch (error) { if (!(error instanceof DOMException && error.name === "AbortError")) setShare("Couldn’t share the link. Use Copy link instead."); }
      }}>Share</button>}
    </div>
    {share && <p role="alert" className="text-[#A12A2A]">{share}</p>}
    <div className="flex flex-wrap gap-2"><button type="button" className={mobileAction} onClick={reset}>Invite another</button><button type="button" className={mobileAction} onClick={close}>Done</button></div>
  </div>;
}

export function CustomerInvites({ invites, available, now, resultsOnly = false }: {
  invites: InviteRow[]; available: boolean; now: number; resultsOnly?: boolean;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<{ invite?: InviteRow }>();
  const opener = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState("");
  const [busy, transition] = useTransition();
  const [cancel, setCancel] = useState<InviteRow>();
  const offline = useConnectionStatus() === "offline";

  function open(button: HTMLButtonElement, invite?: InviteRow) {
    opener.current = button;
    setDialog({ invite });
  }

  return <>
    {!resultsOnly && <button type="button" disabled={!available} className={primary} onClick={event => open(event.currentTarget)}>Invite</button>}
    {resultsOnly && <>
      {error && <p role="alert" className="rounded-xl bg-[#FDE8E8] p-3 text-sm text-[#A12A2A]">{error}</p>}
      {!invites.length ? <div className="rounded-2xl border border-[#E3EEF9] bg-white p-5 text-sm">
        <p>No pending invites.</p>
        <button type="button" disabled={!available} className={`${primary} mt-3`} onClick={event => open(event.currentTarget)}>Invite someone</button>
      </div> : <ul className="space-y-2">{invites.map(invite => {
        const left = Date.parse(invite.expires_at) - now;
        const timestamp = invite.last_sent_at ?? invite.created_at;
        const daysAgo = Math.round((Date.parse(localDay.format(now)) - Date.parse(localDay.format(new Date(timestamp)))) / 86_400_000);
        return <li key={invite.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E3EEF9] bg-white p-3 font-body text-sm text-[#0F2342]">
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-dashed border-[#5B6F89] text-[#5B6F89]"><UserRound size={19} aria-hidden/></span>
          <div className="min-w-0 flex-1 basis-[160px]"><p className="break-words font-semibold">{invite.full_name}</p><p className="break-all text-[#5B6F89]">{invite.email}</p>
            <p className="text-[13px] text-[#5B6F89]">{invite.last_sent_at ? `Sent ${relative.format(-Math.max(daysAgo,0), "day")}` : "Awaiting delivery"}</p></div>
          <span className={`rounded-full px-3 py-1 text-[13px] font-semibold ${left <= 0 ? "bg-slate-100 text-slate-700" : "bg-[#FFF2D6] text-[#8A5A00]"}`}>{left <= 0 ? "Expired" : left <= 172_800_000 ? "Expires soon" : "Invited"}</span>
          <div className="flex flex-wrap gap-2"><button type="button" className={mobileAction} disabled={offline || busy} onClick={event => open(event.currentTarget,invite)}>Resend</button>
            <button type="button" className={`${mobileAction} text-[#A12A2A]`} disabled={offline || busy} onClick={event => { opener.current = event.currentTarget; setCancel(invite); }}>Cancel invite</button></div>
        </li>;
      })}</ul>}
    </>}
    {dialog && <InviteDialog open onClose={() => setDialog(undefined)} initial={dialog.invite} focus={opener}/>}
    {cancel && <Dialog.Root open onOpenChange={open => { if (!open && !busy) setCancel(undefined); }}>
      <ResponsiveSheet finalFocus={opener}>
        <Dialog.Title className="font-heading text-lg font-bold">Cancel invitation?</Dialog.Title>
        <Dialog.Description className="mt-2 text-sm text-[#5B6F89]">The invitation link will stop working.</Dialog.Description>
        <div className="mt-4 flex gap-2">
          <Dialog.Close disabled={busy} className={mobileAction}>Keep invite</Dialog.Close>
          <SubmitButton unstyled type="button" busy={busy} disabled={offline} className={`${mobileAction} bg-[#FDE8E8] text-[#A12A2A]`} onClick={() => transition(async () => {
            setError("");
            try {
              const result = await cancelCustomerInvite(cancel.id);
              if (result.kind === "error") setError(result.error);
              router.refresh();
            } catch { setError("We couldn’t cancel the invitation. Try again."); }
            finally { setCancel(undefined); }
          })}>Cancel invite</SubmitButton>
        </div>
      </ResponsiveSheet>
    </Dialog.Root>}
  </>;
}
