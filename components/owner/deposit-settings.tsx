"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Spinner } from "@/components/loading/Spinner";
import { Dialog, DialogPanel } from "@/components/ui/dialog";
import { useConnectionStatus } from "@/lib/connection/provider";
import { downPaymentQuote, paymentPeso } from "@/lib/payment-format";
import { validSafetyDepositDefault, type OwnerSafetyDeposits } from "@/lib/owner-safety-deposits";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A47B1]";
const primary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#0A47B1] px-6 font-semibold text-white hover:bg-[#0A3D91] disabled:opacity-60 ${focus}`;
const card = "rounded-2xl border border-[#D6E6F7] bg-white p-4 sm:p-5";

const options = [
  { value: "none", title: "Down payment only", description: "Customers pay the down payment online. No safety deposit." },
  { value: "required", title: "Down payment and safety deposit", description: "Customers also bring a refundable safety deposit and pay it to you at pickup." },
] as const;

export function OwnerDepositSettings({ settings, depositRate, save }: {
  settings: OwnerSafetyDeposits;
  depositRate: number;
  save: (mode: OwnerSafetyDeposits["safety_deposit_mode"], car: number, motorcycle: number) => Promise<"saved" | "failed" | "unknown">;
}) {
  const [mode, setMode] = useState(settings.safety_deposit_mode);
  const [car, setCar] = useState(settings.safety_deposit_car?.toString() ?? "");
  const [motorcycle, setMotorcycle] = useState(settings.safety_deposit_motorcycle?.toString() ?? "");
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<"saved" | "failed" | "unknown" | null>(null);
  const saving = useRef(false);
  const [saved, setSaved] = useState(settings);
  const saveButton = useRef<HTMLButtonElement>(null);
  const offline = useConnectionStatus() === "offline";
  const required = mode === "required";
  const carAmount = Number(car);
  const motorcycleAmount = Number(motorcycle);
  const total = 3000;
  const { dueNow, balanceAtPickup, percent } = downPaymentQuote(total, depositRate);
  const dirty = mode !== saved.safety_deposit_mode
    || (required && (carAmount !== Number(saved.safety_deposit_car) || motorcycleAmount !== Number(saved.safety_deposit_motorcycle)));

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || offline || !dirty) return;
    if (required && (!validSafetyDepositDefault(carAmount) || !validSafetyDepositDefault(motorcycleAmount))) return;
    setMessage(null);
    setConfirm(true);
  }

  async function submit() {
    if (saving.current || offline) return;
    saving.current = true;
    setPending(true);
    try {
      const result = await save(mode, carAmount, motorcycleAmount);
      if (result === "saved") {
        setSaved({
          safety_deposit_mode: mode,
          safety_deposit_car: required ? carAmount : null,
          safety_deposit_motorcycle: required ? motorcycleAmount : null,
        });
      }
      setMessage(result);
    } catch {
      setMessage("unknown");
    } finally {
      saving.current = false;
      setPending(false);
      setConfirm(false);
    }
  }

  return <section className="mx-auto max-w-2xl space-y-4 font-body text-sm text-[#0F2342]">
    <header>
      <button type="button" onClick={() => document.getElementById("owner-more-trigger")?.click()} className={`inline-flex min-h-11 items-center gap-2 font-semibold text-[#0A3D91] lg:hidden ${focus}`}>
        <ArrowLeft size={16} aria-hidden /> More
      </button>
      <Link href="/owner/payment-settings" className={`hidden min-h-11 items-center gap-2 font-semibold text-[#0A3D91] lg:inline-flex ${focus}`}>
        <ArrowLeft size={16} aria-hidden /> Payment settings
      </Link>
      <p className="mt-2 text-[13px] font-semibold text-[#0A47B1]">Deposits</p>
      <h1 className="mt-1 font-heading text-2xl font-bold sm:text-3xl">How do you want to protect your vehicles?</h1>
      <p className="mt-2 text-[#5B6F89]">The down payment always holds the dates. You choose if you also collect a safety deposit.</p>
    </header>

    <form className="space-y-4" onSubmit={review}>
      <fieldset role="radiogroup" aria-labelledby="safety-deposit-setting-label" className="space-y-3">
        <legend id="safety-deposit-setting-label" className="sr-only">Safety deposit setting</legend>
        {options.map(option => <label key={option.value} className={`flex min-h-11 cursor-pointer items-start gap-3 ${card} ${mode === option.value ? "border-[#0A47B1]! bg-[#F3F9FF]! ring-1 ring-[#0A47B1]" : "hover:bg-[#F3F9FF]"}`}>
          <input className={`mt-1 size-4 shrink-0 accent-[#0A47B1] ${focus}`} type="radio" name="deposit-mode" value={option.value} checked={mode === option.value} onChange={() => { setMode(option.value); setMessage(null); }} />
          <span><strong className="block">{option.title}</strong><span className="mt-1 block text-[#5B6F89]">{option.description}</span></span>
        </label>)}
      </fieldset>

      {required && <div className={card}>
        <div className="grid gap-3 sm:grid-cols-2">
          {([{ label: "Cars", value: car, update: setCar }, { label: "Motorcycles", value: motorcycle, update: setMotorcycle }]).map(({ label, value, update }) =>
            <label key={label} className="block font-semibold">{label} (₱)
              <input required type="number" min={100} max={100000} step={1} value={value} onChange={event => { update(event.target.value); setMessage(null); }}
                className={`mt-1 block min-h-11 w-full rounded-xl border border-[#D6E6F7] px-3 text-base ${focus}`} />
            </label>)}
        </div>
        <p className="mt-3 text-[#5B6F89]">You collect it at pickup and return it after the vehicle is back in good condition. You can change the amount for each vehicle.</p>
      </div>}

      <section className={card}>
        <h2 className="font-heading text-lg font-bold">What a customer sees</h2>
        <p className="mt-1 text-[#5B6F89]">Example for a 2-day self-drive rental</p>
        <dl className="mt-4 space-y-2">
          <div className="flex justify-between gap-3"><dt>Rental total</dt><dd>{paymentPeso(total)}</dd></div>
          <div className="flex justify-between gap-3 font-semibold"><dt>Down payment ({Number(percent.toFixed(2))}%) · paid online</dt><dd>{paymentPeso(dueNow)}</dd></div>
          <div className="flex justify-between gap-3 text-[#5B6F89]"><dt>Balance at pickup</dt><dd>{paymentPeso(balanceAtPickup)}</dd></div>
          {required && <div className="space-y-2 border-t border-[#E3EEF9] pt-2">
            <div className="flex justify-between gap-3"><dt>Safety deposit · car</dt><dd>{validSafetyDepositDefault(carAmount) ? paymentPeso(carAmount) : "—"}</dd></div>
            <div className="flex justify-between gap-3"><dt>Safety deposit · motorcycle</dt><dd>{validSafetyDepositDefault(motorcycleAmount) ? paymentPeso(motorcycleAmount) : "—"}</dd></div>
          </div>}
        </dl>
      </section>

      <div className="sticky bottom-[calc(88px+env(safe-area-inset-bottom))] z-10 space-y-2 border-t border-[#D6E6F7] bg-[#f4f7fc] py-3 lg:bottom-0">
        {message === "saved" && <p role="status" className="font-semibold text-[#12703A]">Deposit settings saved.</p>}
        {message === "failed" && <p role="alert" className="font-semibold text-[#A12A2A]">Couldn’t save. Your previous setting is unchanged.</p>}
        {message === "unknown" && <p role="alert" className="font-semibold text-[#8A5A00]">We couldn’t confirm the save. Try again when your connection is back.</p>}
        <button ref={saveButton} type="submit" disabled={offline || pending || !dirty} className={`w-full sm:w-auto ${primary}`}>{message === "failed" || message === "unknown" ? "Try again" : "Save"}</button>
      </div>
    </form>

    <Dialog.Root open={confirm} onOpenChange={open => { if (!saving.current) setConfirm(open); }}>
      <DialogPanel finalFocus={saveButton} className="max-sm:inset-x-0! max-sm:top-auto! max-sm:bottom-0 max-sm:w-full! max-sm:translate-x-0! max-sm:translate-y-0! max-sm:rounded-b-none! max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <Dialog.Title className="font-heading text-xl font-bold">Confirm deposit settings</Dialog.Title>
        <Dialog.Description className="mt-2 text-sm leading-relaxed text-[#5B6F89]">
          {required
            ? `Customers will see a refundable safety deposit of ${paymentPeso(carAmount)} for cars and ${paymentPeso(motorcycleAmount)} for motorcycles that use these defaults.`
            : "New vehicles will start with down payment only."} This applies to new bookings only. Bookings that already exist keep their current terms.
        </Dialog.Description>
        <p className="mt-2 text-sm text-[#5B6F89]">To update the safety deposit on an existing vehicle, edit its listing.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Dialog.Close type="button" disabled={pending} className={`min-h-11 rounded-full border border-[#D6E6F7] px-5 text-sm font-semibold text-[#0A3D91] ${focus}`}>Cancel</Dialog.Close>
          <button type="button" disabled={offline || pending} onClick={() => void submit()} className={`${primary} text-sm`}>
            {pending && <Spinner className="size-4 text-white" label="Saving" />}
            {pending ? "Saving…" : "Yes, save"}
          </button>
        </div>
      </DialogPanel>
    </Dialog.Root>
  </section>;
}
