"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { saveAgentMarkup } from "@/lib/agents/actions";
import { agentModeLabel, validMarkup, type AgentVehicle } from "@/lib/agents/model";
import { paymentPeso } from "@/lib/payment-format";
import { useConnectionStatus } from "@/lib/connection/provider";
import { Spinner } from "@/components/loading/Spinner";
import { staffAction, staffCard, staffInput, staffPrimary } from "@/components/staff/shared";
import { ShareAgentVehicle } from "./share";

const amounts = [100,200,300,500];

export function MarkupForm({ vehicle, agentId }: { vehicle: AgentVehicle; agentId: string }) {
  const [input,setInput] = useState(String(vehicle.markup));
  const [saved,setSaved] = useState(Number(vehicle.markup));
  const [share,setShare] = useState(false);
  const [error,setError] = useState("");
  const [pending,startTransition] = useTransition();
  const saving = useRef(false);
  const offline = useConnectionStatus() === "offline";
  const markup = Number(input);
  const base = Number(vehicle.owner_rate);
  const max = Number(vehicle.max_markup);
  const amount = validMarkup(markup,max) ? markup : 0;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (offline || saving.current || !input || !validMarkup(markup,max)) return;
    saving.current = true;
    setError("");
    startTransition(async () => {
      try {
        const result = await saveAgentMarkup(vehicle.car_id,vehicle.mode,markup);
        if (result.error) return setError(result.error);
        setSaved(markup);
        setShare(true);
      } catch {
        setError("We couldn’t confirm the save. Refresh to check your markup and try again.");
      } finally { saving.current = false; }
    });
  }
  return <>
    <form onSubmit={save} className="space-y-4" aria-busy={pending}>
      <section className={`${staffCard} space-y-3`}>
        <div><h2 className="font-heading text-lg font-semibold">{vehicle.vehicle}</h2><p className="text-[#5B6F89]">{agentModeLabel(vehicle.mode)} · Owner price {paymentPeso(base)} per day</p></div>
        <label className="block font-semibold">Your markup per day (₱)
          <input className={staffInput} value={input} type="number" min={0} max={max} step="0.01" required
            onChange={event => setInput(event.target.value)} aria-describedby="markup-limit" />
        </label>
        <p id="markup-limit" className="text-[13px] text-[#5B6F89]">Maximum {paymentPeso(max)} per day.</p>
        <div className="flex flex-wrap gap-2">{amounts.map(value => <button key={value} type="button" className={staffAction} disabled={pending || value > max}
          aria-pressed={markup === value} onClick={() => setInput(String(value))}>₱{value}</button>)}</div>
        {amount > base/2 && <p className="rounded-lg bg-[#FFF2D6] p-3 text-[#8A5A00]">This is high. Customers may choose other vehicles.</p>}
      </section>
      <section className={`${staffCard} space-y-3`}>
        <h2 className="font-heading text-lg font-semibold">Customer pays</h2>
        <dl className="space-y-2">
          <div className="flex justify-between gap-3"><dt>Owner’s price</dt><dd>{paymentPeso(base)}</dd></div>
          <div className="flex justify-between gap-3"><dt>Your markup</dt><dd>{paymentPeso(amount)}</dd></div>
          <div className="flex justify-between gap-3 border-t border-[#D6E6F7] pt-2 font-bold"><dt>Customer pays per day</dt><dd>{paymentPeso(base+amount)}</dd></div>
        </dl>
        <p className="rounded-lg bg-[#E3F7EA] p-3 text-[#12703A]">You earn {paymentPeso(amount*2)} on a 2-day rental.</p>
      </section>
      {error && <p role="alert" className="text-sm text-[#A12A2A]">{error}</p>}
      <button disabled={pending || offline} className={`${staffPrimary} w-full gap-2`}>{pending && <Spinner className="size-4" />} Save and share</button>
    </form>
    <ShareAgentVehicle vehicle={vehicle} agentId={agentId} amount={saved} open={share} onOpenChange={setShare} />
  </>;
}
