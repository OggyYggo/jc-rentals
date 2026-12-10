"use client";

import { useMemo, useState } from "react";
import { Edit2, Minus, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogPanel } from "@/components/ui/dialog";
import { discountPercent, type RateTier } from "@/lib/pricing";
import { paymentPeso } from "@/lib/payment-format";

type Mode = "self_drive" | "with_driver";
type Editing = { index: number | null; minDays: number; dailyRate: string };

const inputClass = "min-h-11 w-full min-w-0 rounded-xl border border-[#D6E6F7] bg-white px-3 text-base text-[#0F2342] focus-visible:outline-2 focus-visible:outline-[#0A47B1]";

function sorted(tiers: RateTier[]) {
  return [...tiers].sort((a, b) => a.minDays - b.minDays);
}

export function CarRateTierEditor({ mode, basePrice, tiers, onChange, disabled = false }: {
  mode: Mode;
  basePrice: number;
  tiers: RateTier[];
  onChange: (tiers: RateTier[]) => void;
  disabled?: boolean;
}) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState("");
  const values = useMemo(() => sorted(tiers), [tiers]);
  const modeName = mode === "self_drive" ? "Self-drive" : "With driver";

  function openAdd() {
    setError("");
    setEditing({ index: null, minDays: 3, dailyRate: "" });
  }

  function openEdit(index: number) {
    const tier = values[index];
    setError("");
    setEditing({ index, minDays: tier.minDays, dailyRate: String(tier.dailyRate) });
  }

  function saveTier() {
    if (!editing) return;
    const dailyRate = Number(editing.dailyRate);
    if (!Number.isInteger(editing.minDays) || editing.minDays < 2 || editing.minDays > 365) {
      setError("Choose a rental length from 2 to 365 days.");
      return;
    }
    if (!Number.isFinite(dailyRate) || dailyRate <= 0 || Math.round(dailyRate * 100) !== dailyRate * 100) {
      setError("Enter a valid daily price.");
      return;
    }
    if (dailyRate >= basePrice) {
      setError(`Must be lower than ${paymentPeso(basePrice)}.`);
      return;
    }
    const otherTiers = values.filter((_, index) => index !== editing.index);
    if (otherTiers.some(tier => tier.minDays === editing.minDays)) {
      setError("A discount for that day count already exists.");
      return;
    }
    const earlier = otherTiers.filter(tier => tier.minDays < editing.minDays).sort((a, b) => b.minDays - a.minDays)[0];
    if (earlier && dailyRate >= earlier.dailyRate) {
      setError(`Must be lower than the ${earlier.minDays}-day price.`);
      return;
    }
    const later = otherTiers.filter(tier => tier.minDays > editing.minDays).sort((a, b) => a.minDays - b.minDays)[0];
    if (later && dailyRate <= later.dailyRate) {
      setError(`The ${later.minDays}-day price must be lower than this price.`);
      return;
    }
    const next = [...otherTiers, { minDays: editing.minDays, dailyRate }];
    if (next.length > 3) {
      setError("You can add up to 3 discounts per rental mode.");
      return;
    }
    onChange(sorted(next));
    setEditing(null);
  }

  function removeTier() {
    if (!editing || editing.index == null) return;
    onChange(values.filter((_, index) => index !== editing.index));
    setEditing(null);
  }

  return <section className="mt-4 min-w-0 rounded-xl border border-[#D6E6F7] bg-[#F3F9FF] p-3.5" aria-label={`${modeName} longer-rental discounts`}>
    <h4 className="font-heading text-sm font-bold text-[#0F2342]">Stay longer, pay less</h4>
    <p className="mt-1 text-[13px] text-[#5B6F89]">Set lower daily prices for longer rentals.</p>
    {values.length > 0 && <ul className="mt-3 space-y-2">
      {values.map((tier, index) => <li key={`${tier.minDays}-${index}`} className="flex min-w-0 items-center gap-2 rounded-xl border border-[#D6E6F7] bg-white p-3">
        <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-[#0F2342]">{tier.minDays}+ days · {paymentPeso(tier.dailyRate)} / day</p>
          <span className="mt-1 inline-flex min-h-7 items-center rounded-full bg-[#E3F7EA] px-2.5 text-[13px] font-semibold text-[#0B4A27]">{discountPercent(basePrice, tier.dailyRate)}% off</span>
        </div>
        <button type="button" disabled={disabled} onClick={() => openEdit(index)} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-[13px] font-semibold text-[#0A47B1] focus-visible:outline-2 focus-visible:outline-[#0A47B1]"><Edit2 size={15} aria-hidden="true"/>Edit</button>
      </li>)}
    </ul>}
    {values.length < 3 && <button type="button" disabled={disabled || basePrice <= 0} onClick={openAdd} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#8FB3DD] bg-white px-3 text-sm font-semibold text-[#0A47B1] focus-visible:outline-2 focus-visible:outline-[#0A47B1]"><Plus size={17} aria-hidden="true"/>Add a discount</button>}
    <p className="mt-2 text-[13px] text-[#5B6F89]">Up to 3 discounts. Each one must be lower than the one before.</p>
    <div className="mt-4 overflow-hidden rounded-xl border border-[#D6E6F7] bg-white">
      <h5 className="px-3 pt-3 text-[13px] font-semibold text-[#5B6F89]">What customers will see</h5>
      <table className="mt-2 w-full text-left text-[13px]">
        <thead className="sr-only"><tr><th>Rental length</th><th>Daily price</th></tr></thead>
        <tbody>{(() => {
          const ranges = [{ label: values[0] ? `1–${values[0].minDays - 1} days` : "1–2 days", rate: basePrice }];
          values.forEach((tier, index) => ranges.push({ label: values[index + 1] ? `${tier.minDays}–${values[index + 1].minDays - 1} days` : `${tier.minDays}+ days`, rate: tier.dailyRate }));
          return ranges.map((range, index) => <tr key={`${range.label}-${index}`} className="border-t border-[#EAF1F8]"><th scope="row" className="px-3 py-2 font-medium text-[#5B6F89]">{range.label}</th><td className="px-3 py-2 text-right font-semibold text-[#0F2342]">{paymentPeso(range.rate)} / day</td></tr>);
        })()}</tbody>
      </table>
    </div>

    <Dialog.Root open={Boolean(editing)} onOpenChange={open => { if (!open) { setEditing(null); setError(""); } }}>
      {editing && <DialogPanel className="space-y-4 font-body max-sm:inset-x-0! max-sm:top-auto! max-sm:bottom-0 max-sm:w-full! max-sm:translate-x-0! max-sm:translate-y-0! max-sm:rounded-b-none! max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div><Dialog.Title className="font-heading text-lg font-bold">{editing.index == null ? "Add a discount" : "Edit discount"}</Dialog.Title><Dialog.Description className="mt-1 text-[13px] text-[#5B6F89]">{modeName} price · choose when it applies and the lower daily price.</Dialog.Description></div>
        <div className="space-y-2">
          <span className="block text-sm font-semibold">Applies from</span>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Reduce minimum rental days" disabled={editing.minDays <= 2} onClick={() => setEditing({ ...editing, minDays: editing.minDays - 1 })} className="grid size-11 shrink-0 place-items-center rounded-full border border-[#D6E6F7] disabled:opacity-40"><Minus size={17} aria-hidden="true"/></button>
            <label className="min-w-0 flex-1"><span className="sr-only">Minimum rental days</span><input type="number" min={2} max={365} step={1} value={editing.minDays} onChange={event => setEditing({ ...editing, minDays: Number(event.target.value) })} className={inputClass}/></label>
            <span className="shrink-0 text-sm text-[#5B6F89]">days or more</span>
            <button type="button" aria-label="Increase minimum rental days" disabled={editing.minDays >= 365} onClick={() => setEditing({ ...editing, minDays: editing.minDays + 1 })} className="grid size-11 shrink-0 place-items-center rounded-full border border-[#D6E6F7] disabled:opacity-40"><Plus size={17} aria-hidden="true"/></button>
          </div>
        </div>
        <label className="block space-y-2 text-sm font-semibold">Price per day
          <div className="relative"><span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6F89]">₱</span><input type="number" min="0.01" step="0.01" value={editing.dailyRate} onChange={event => setEditing({ ...editing, dailyRate: event.target.value })} className={`${inputClass} pl-8`}/></div>
        </label>
        <p aria-live="polite" className="rounded-xl bg-[#E3F7EA] p-3 text-[13px] font-medium text-[#0B4A27]">{Number(editing.dailyRate) > 0 && basePrice > Number(editing.dailyRate)
          ? `That is ${discountPercent(basePrice, Number(editing.dailyRate))}% off the normal price of ${paymentPeso(basePrice)}.`
          : `Normal price is ${paymentPeso(basePrice)} per day.`}</p>
        {error && <p role="alert" className="text-[13px] font-medium text-[#A12A2A]">{error}</p>}
        <div className="flex flex-wrap gap-2 border-t border-[#EAF1F8] pt-3">
          <Dialog.Close className="min-h-11 flex-1 rounded-full border border-[#D6E6F7] px-4 text-sm font-semibold">Cancel</Dialog.Close>
          {editing.index != null && <button type="button" onClick={removeTier} className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold text-[#A12A2A]"><Trash2 size={16} aria-hidden="true"/>Remove</button>}
          <button type="button" onClick={saveTier} className="min-h-11 flex-1 rounded-full bg-[#0A47B1] px-4 text-sm font-semibold text-white">Save</button>
        </div>
      </DialogPanel>}
    </Dialog.Root>
  </section>;
}
